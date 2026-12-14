import logging
import re
from contextlib import contextmanager
from datetime import date

from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.adapters import formulario_mapeo as mapeo
from app.adapters.google_forms_client import obtener_fuente
from app.core.config import settings
from app.core.errors import Conflicto, FuenteNoDisponible, NoEncontrado, ReglaNegocio
from app.core.textos import normalizar
from app.db.session import engine
from app.models import Usuario
from app.repositories import acudiente_repository as acudientes_repo
from app.repositories import catalogo_repository as catalogos
from app.repositories import formulario_repository as formularios
from app.repositories import persona_repository as personas
from app.repositories import vinculo_repository as vinculos
from app.schemas.validadores import (
    DOCUMENTO_GENERAL,
    error_documento,
    limpiar_documento,
    limpiar_telefono,
)
from app.services import auditoria_service as bitacora
from app.services import coherencia
from app.services.beneficiario_service import _es_menor

DOC = re.compile(DOCUMENTO_GENERAL)  # forma general; la regla por tipo es error_documento
log = logging.getLogger("monteverde.importacion")

# Clave del bloqueo de PostgreSQL que evita dos importaciones simultaneas
# (la automatica y la del boton)
CLAVE_BLOQUEO = 7_310_001

# La importacion automatica solo registra en la bitacora el primer fallo de
# una racha, para no llenarla con un evento por minuto
_estado = {"fallando": False}


SIN_OBSERVACIONES = (
    "Sin observaciones: los datos parecen estar bien. Revísalos y márcala como atendida"
)


class EnRevision(Exception):
    """La respuesta necesita que el administrador la revise."""


class SinAutorizacion(ReglaNegocio):
    """No se autorizo el tratamiento de datos: no se conserva la respuesta."""


def _mismo_nombre(usuario: Usuario, nombres: str, apellidos: str) -> bool:
    return normalizar(f"{usuario.nombres} {usuario.apellidos}") == normalizar(
        f"{nombres} {apellidos}"
    )


def _incoherencias(d: dict, nacimiento: date) -> list[str]:
    """Datos que no cuadran entre si. No impiden crear el registro, pero lo dejan en revision."""
    edad = coherencia.edad(nacimiento)
    bautizado, comunion = mapeo.sacramentos(d.get("sacramentos"))
    motivos = coherencia.incoherencias(
        mapeo.tipo_documento(d.get("tipo_documento")), nacimiento, bautizado, comunion
    )
    respuesta = normalizar(d.get("es_menor"))
    if respuesta:
        dice_menor = respuesta.startswith("si")
        if dice_menor != (edad < 18):
            motivos.append(
                f"Respondió que {'es' if dice_menor else 'no es'} menor de edad, "
                f"pero según la fecha de nacimiento tiene {edad} años"
            )
    return motivos


def _telefono(valor, etiqueta: str, avisos: list[str]) -> str | None:
    """Telefono limpio o None; si trae letras u otros simbolos se avisa y no se guarda."""
    try:
        return limpiar_telefono(valor)
    except ValueError:
        avisos.append(f"{etiqueta}: telefono invalido ({valor}); no se guardo")
        return None


def _acudiente(
    db, d, clave, etiqueta, documento_persona, id_barrio, avisos, revision
) -> bool:
    """Crea o reutiliza el acudiente y lo vincula. Devuelve True si quedo vinculado."""
    nombres = d.get(f"{clave}_nombres")
    apellidos = d.get(f"{clave}_apellidos")
    documento = limpiar_documento(d.get(f"{clave}_documento"))
    if not nombres and not apellidos and not documento:
        return False
    if not nombres or not apellidos:
        avisos.append(f"{etiqueta}: faltan nombres o apellidos; no se vinculo")
        return False
    mensaje = error_documento(mapeo.tipo_documento(d.get(f"{clave}_tipo_documento")), documento)
    if mensaje:
        avisos.append(f"{etiqueta}: documento inválido ({mensaje}); no se vinculo")
        return False
    if documento == documento_persona:
        avisos.append(f"{etiqueta}: el documento coincide con el del aspirante; no se vinculo")
        return False
    existente = personas.obtener_usuario(db, documento)
    if existente is not None and not _mismo_nombre(existente, nombres, apellidos):
        revision.append(
            f"{etiqueta}: el documento {documento} ya esta registrado con otro nombre; "
            "no se vinculo"
        )
        return False
    correo = d.get(f"{clave}_correo")
    if correo and not mapeo.correo_valido(correo):
        avisos.append(f"{etiqueta}: correo invalido; no se guardo")
        correo = None
    vinculos.crear_o_reutilizar_acudiente(
        db,
        {
            "numero_identificacion": documento,
            "tipo_identificacion": mapeo.tipo_documento(d.get(f"{clave}_tipo_documento")),
            "nombres": nombres,
            "apellidos": apellidos,
        },
        {
            "ocupacion": d.get(f"{clave}_ocupacion"),
            "estado_civil": d.get(f"{clave}_estado_civil"),
            "nivel_escolar": d.get(f"{clave}_nivel_escolar"),
            "telefono": _telefono(d.get(f"{clave}_telefono"), etiqueta, avisos),
            "correo": correo,
            "id_barrio": id_barrio,
        },
    )
    vinculo = (d.get(f"{clave}_parentesco") or "Acudiente")[:50]
    vinculos.vincular(db, documento, documento_persona, vinculo)
    return True


def _documento_repetido(db: Session, d: dict) -> Usuario | None:
    """Beneficiario que ya tiene el documento de un aspirante "nuevo" (o None).

    Dos personas no pueden tener el mismo documento: la respuesta se guarda como
    "duplicada" para poder consultarla, pero no se procesa ni pide revision.
    """
    if not normalizar(d.get("tipo_registro")).startswith("nuevo"):
        return None
    documento = limpiar_documento(d.get("documento"))
    if not DOC.match(documento) or personas.obtener_persona(db, documento) is None:
        return None
    return personas.obtener_usuario(db, documento)


def _procesar(db: Session, d: dict, avisos: list[str]) -> tuple[str, list[str]]:
    """Procesa una respuesta. Devuelve el documento y los motivos de revision."""
    if not mapeo.es_si(d.get("autorizacion")):
        raise SinAutorizacion("No se acepto la autorizacion de tratamiento de datos")
    registro = normalizar(d.get("tipo_registro"))
    if registro.startswith("nuevo"):
        es_nuevo = True
    elif registro.startswith("antiguo"):
        es_nuevo = False
    else:
        raise ReglaNegocio("Tipo de registro no reconocido (nuevo o antiguo)")
    documento = limpiar_documento(d.get("documento"))
    mensaje = error_documento(mapeo.tipo_documento(d.get("tipo_documento")), documento)
    if mensaje:
        raise ReglaNegocio(f"Documento de identidad inválido: {mensaje}")
    nombres, apellidos = d.get("nombres"), d.get("apellidos")
    if not nombres or not apellidos:
        raise ReglaNegocio("Faltan los nombres o los apellidos")
    nacimiento = mapeo.parsear_fecha(d.get("fecha_nacimiento"))
    if nacimiento is None or nacimiento >= date(date.today().year, 1, 1):
        raise ReglaNegocio("Fecha de nacimiento invalida")

    existente = personas.obtener_usuario(db, documento)
    persona = personas.obtener_persona(db, documento)
    # Si el documento ya es de un beneficiario la respuesta ni se importa
    # (_documento_repetido). Aqui solo llega si es de un acudiente u otro usuario:
    # puede ser la misma persona adulta inscribiendose, por eso se revisa
    if es_nuevo and existente is not None:
        raise EnRevision(
            f"El documento ya está registrado a nombre de {existente.nombres} "
            f"{existente.apellidos} como acudiente u otro usuario; revisa si es la misma "
            "persona. No se creó nada"
        )
    if es_nuevo:
        parecido = next(
            (u for u in personas.nacidos_el(db, nacimiento) if _mismo_nombre(u, nombres, apellidos)),
            None,
        )
        if parecido is not None:
            raise EnRevision(
                f"Posible duplicado: ya existe {parecido.nombres} {parecido.apellidos} con la misma "
                f"fecha de nacimiento y otro documento ({parecido.tipo_identificacion} "
                f"{parecido.numero_identificacion}); no se creó"
            )
    if not es_nuevo:
        if existente is None or persona is None:
            raise EnRevision("Se marco como antiguo, pero el documento no existe")
        # Evita que alguien cambie los datos de otra persona escribiendo su documento
        if (
            not _mismo_nombre(existente, nombres, apellidos)
            or persona.fecha_nacimiento != nacimiento
        ):
            raise EnRevision(
                "Se marco como antiguo, pero los nombres o la fecha de nacimiento "
                "no coinciden con el registro existente; no se modifico nada"
            )

    localidad = mapeo.localidad(d.get("localidad"))
    barrio = catalogos.buscar_barrio(db, d.get("barrio"), localidad)
    institucion = catalogos.buscar_institucion(db, d.get("colegio"))
    religion = catalogos.buscar_religion(db, d.get("religion"))
    eps = catalogos.buscar_eps(db, d.get("eps"))
    correo = d.get("correo")
    if correo and not mapeo.correo_valido(correo):
        avisos.append("Correo invalido; no se guardo")
        correo = None

    notas = []
    for clave, encontrado, nombre in (
        ("barrio", barrio, "Barrio"),
        ("colegio", institucion, "Colegio"),
        ("religion", religion, "Religion"),
        ("eps", eps, "EPS"),
    ):
        if d.get(clave) and encontrado is None:
            avisos.append(f"{nombre} no encontrado en el catalogo")
            notas.append(f"{nombre} informado: {d[clave]}")
    if d.get("localidad") and localidad is None:
        avisos.append("Localidad no reconocida")
        notas.append(f"Localidad informada: {d['localidad']}")

    id_barrio = barrio.id_barrio if barrio else None
    id_institucion = institucion.id_institucion if institucion else None

    telefono = _telefono(d.get("telefono"), "Aspirante", avisos)

    if not es_nuevo:
        actualizar = {
            "telefono": telefono,
            "correo": correo,
            "direccion": d.get("direccion"),
            "grado": d.get("grado"),
            "id_barrio": id_barrio,
            "id_institucion": id_institucion,
        }
        for campo, valor in actualizar.items():
            if valor is not None:
                setattr(persona, campo, valor)
        db.flush()
        return documento, _incoherencias(d, nacimiento)

    if not d.get("tipo_documento"):
        avisos.append("Falta el tipo de documento")
    bautizado, comunion = mapeo.sacramentos(d.get("sacramentos"))
    personas.crear(
        db,
        {
            "numero_identificacion": documento,
            "tipo_identificacion": mapeo.tipo_documento(d.get("tipo_documento")),
            "nombres": nombres,
            "apellidos": apellidos,
        },
        {
            "fecha_nacimiento": nacimiento,
            "direccion": d.get("direccion"),
            "id_barrio": id_barrio,
            "correo": correo,
            "telefono": telefono,
            "estrato_socioeconomico": mapeo.estrato(d.get("estrato")),
            "id_eps": eps.id_eps if eps else None,
            "id_religion": religion.id_religion if religion else None,
            "bautizado": bautizado,
            "primera_comunion": comunion,
            "id_institucion": id_institucion,
            "grado": d.get("grado"),
            "observaciones": "; ".join(notas) or None,
            "foto_url": d.get("foto"),
            "boletin_url": d.get("boletin"),
            "autoriza_tratamiento_datos": True,
        },
    )
    nombre_programa = d.get("programa") or settings.programa_inscripcion
    programa = catalogos.programa_por_nombre(db, nombre_programa)
    if programa is None:
        avisos.append(f"Programa no encontrado: {nombre_programa}")
    else:
        vinculos.inscribir_programa(db, programa.id_programa, documento)

    revision: list[str] = _incoherencias(d, nacimiento)
    vinculados = [
        _acudiente(db, d, clave, etiqueta, documento, id_barrio, avisos, revision)
        for clave, etiqueta in (
            ("acudiente1", "Acudiente principal"),
            ("acudiente2", "Segundo acudiente"),
        )
    ]
    if _es_menor(nacimiento) and not any(vinculados):
        avisos.append(
            "Menor de edad sin acudiente vinculado: no podra ser admitido hasta vincular uno"
        )

    if d.get("preceptor") and not normalizar(d["preceptor"]).startswith("ninguno"):
        preceptor = catalogos.buscar_preceptor(db, d["preceptor"])
        if preceptor is None:
            avisos.append("Preceptor no encontrado")
        else:
            vinculos.asignar_preceptor(db, documento, preceptor.numero_identificacion)
    return documento, revision


@contextmanager
def _bloqueo():
    """Bloqueo de sesion de PostgreSQL en una conexion propia."""
    with engine.connect() as conn:
        obtenido = bool(
            conn.execute(text("SELECT pg_try_advisory_lock(:k)"), {"k": CLAVE_BLOQUEO}).scalar()
        )
        try:
            yield obtenido
        finally:
            if obtenido:
                conn.execute(text("SELECT pg_advisory_unlock(:k)"), {"k": CLAVE_BLOQUEO})
            conn.commit()


def importar(
    db: Session, admin_documento: str | None, ip: str | None, automatica: bool = False
) -> dict | None:
    """Importa las respuestas nuevas. En modo automatico devuelve None si ya hay
    otra importacion en curso; en modo manual responde 409."""
    with _bloqueo() as obtenido:
        if not obtenido:
            if automatica:
                return None
            raise Conflicto("Ya hay una importacion en curso; intente de nuevo en unos segundos")
        return _importar(db, admin_documento, ip, automatica)


def _importar(db: Session, admin_documento, ip, automatica: bool) -> dict:
    origen = "automatica" if automatica else "manual"
    try:
        filas = obtener_fuente().leer()
    except FuenteNoDisponible as e:
        if not (automatica and _estado["fallando"]):
            bitacora.registrar(
                db, "IMPORTAR", "fallo", admin_documento, ip=ip, detalle=f"{origen}: {e}"
            )
            db.commit()
        if automatica:
            _estado["fallando"] = True
        raise
    _estado["fallando"] = False
    conteo = {
        "leidas": len(filas),
        "nuevas": 0,
        "procesadas": 0,
        "revision": 0,
        "error": 0,
        "omitidas": 0,
        "duplicadas": 0,
    }
    for fila in filas:
        d = mapeo.mapear_fila(fila)
        id_respuesta = mapeo.identificador(d, fila)
        if formularios.existe(db, id_respuesta):
            conteo["omitidas"] += 1
            continue
        # Despues de "ya importada": la respuesta que creo al beneficiario no es duplicada
        existente = _documento_repetido(db, d)
        registro = formularios.guardar(db, id_respuesta, mapeo.fecha_marca(d), fila)
        conteo["nuevas"] += 1
        if existente is not None:
            registro.estado_procesamiento = "duplicada"
            registro.numero_identificacion = existente.numero_identificacion
            registro.error = (
                f"Documento repetido: ya está registrado a nombre de {existente.nombres} "
                f"{existente.apellidos}. No se creó ni se modificó nada"
            )
            conteo["duplicadas"] += 1
            db.flush()
            continue
        avisos: list[str] = []
        estado, mensaje, documento = "procesada", None, None
        try:
            with db.begin_nested():
                documento, revision = _procesar(db, d, avisos)
            # Toda respuesta queda en revision: solo pasa a procesada cuando el
            # administrador la revisa y la marca como atendida
            estado = "revision"
            mensaje = "; ".join(revision + avisos) or SIN_OBSERVACIONES
        except EnRevision as e:
            estado, mensaje = "revision", str(e)
        except SinAutorizacion as e:
            # Sin autorizacion no se conservan los datos personales de la respuesta
            estado, mensaje = "error", str(e)
            registro.datos = {"Marca temporal": d.get("marca_temporal")}
            registro.estado_procesamiento = estado
            registro.error = mensaje
            conteo["error"] += 1
            db.flush()
            continue
        except (ReglaNegocio, Conflicto) as e:
            estado, mensaje = "error", str(e)
        except IntegrityError:
            estado, mensaje = "error", "Datos invalidos: referencias o duplicados"
        if documento is None:
            crudo = limpiar_documento(d.get("documento"))
            documento = crudo if DOC.match(crudo) else None
        registro.estado_procesamiento = estado
        registro.error = mensaje
        registro.numero_identificacion = documento
        conteo["procesadas" if estado == "procesada" else estado] += 1
        db.flush()
    # La automatica solo deja rastro cuando hubo respuestas nuevas
    if not automatica or conteo["nuevas"]:
        bitacora.registrar(
            db, "IMPORTAR", "ok", admin_documento, ip=ip,
            detalle=f"{origen}: " + ", ".join(f"{k}={v}" for k, v in conteo.items()),
        )
    db.commit()
    if automatica and conteo["nuevas"]:
        log.info("Importacion automatica: %s", conteo)
    return conteo


def listar(db: Session, admin_documento: str, estado, page, size, ip, id_programa=None):
    total, items = formularios.listar(db, estado, page, size, id_programa)
    bitacora.registrar(db, "LISTAR_INSCRIPCIONES", "ok", admin_documento, ip=ip)
    db.commit()
    return {"total": total, "page": page, "size": size, "items": items}


def detalle(db: Session, admin_documento: str, id_inscripcion: int, ip):
    registro = formularios.obtener(db, id_inscripcion)
    if registro is None:
        raise NoEncontrado("Inscripcion no encontrada")
    bitacora.registrar(
        db, "CONSULTAR_INSCRIPCION", "ok", admin_documento,
        recurso=f"inscripcion:{id_inscripcion}", ip=ip,
    )
    db.commit()
    def resumen(fila):
        _, usuario, estado = fila
        return {
            "numero_identificacion": usuario.numero_identificacion,
            "nombres": usuario.nombres,
            "apellidos": usuario.apellidos,
            "estado": estado.value if hasattr(estado, "value") else estado,
        }

    beneficiario = posible = None
    fila = personas.obtener(db, registro.numero_identificacion) if registro.numero_identificacion else None
    if fila is not None:
        beneficiario = resumen(fila)
    else:
        # Mismo nombre y fecha de nacimiento con otro documento (p. ej. paso de TI a CC)
        d = mapeo.mapear_fila(registro.datos or {})
        nacimiento = mapeo.parsear_fecha(d.get("fecha_nacimiento"))
        if nacimiento and d.get("nombres") and d.get("apellidos"):
            parecido = next(
                (u for u in personas.nacidos_el(db, nacimiento)
                 if _mismo_nombre(u, d["nombres"], d["apellidos"])),
                None,
            )
            if parecido is not None:
                posible = resumen(personas.obtener(db, parecido.numero_identificacion))
    return {
        "id": registro.id,
        "id_respuesta": registro.id_respuesta,
        "fecha_respuesta": registro.fecha_respuesta,
        "estado_procesamiento": registro.estado_procesamiento,
        "error": registro.error,
        "numero_identificacion": registro.numero_identificacion,
        "fecha_importacion": registro.fecha_importacion,
        "datos": registro.datos,
        "beneficiario": beneficiario,
        "posible_duplicado": posible,
    }


def atender(db: Session, admin_documento: str, id_inscripcion: int, ip):
    """El administrador reviso el caso (p. ej. desde la ficha) y lo da por resuelto."""
    registro = formularios.obtener(db, id_inscripcion)
    if registro is None:
        raise NoEncontrado("Inscripcion no encontrada")
    if registro.estado_procesamiento not in formularios.PENDIENTES:
        raise ReglaNegocio("Solo se atienden inscripciones en revision o con error")
    formularios.marcar_atendida(registro, "Atendida por el administrador")
    bitacora.registrar(
        db, "ATENDER_INSCRIPCION", "ok", admin_documento,
        recurso=f"inscripcion:{id_inscripcion}", ip=ip,
    )
    db.commit()
    return registro


def descartar(db: Session, admin_documento: str, id_inscripcion: int, ip):
    registro = formularios.obtener(db, id_inscripcion)
    if registro is None:
        raise NoEncontrado("Inscripcion no encontrada")
    if registro.estado_procesamiento not in {"revision", "error", "duplicada"}:
        raise ReglaNegocio("Solo se descartan inscripciones en revision, con error o duplicadas")
    registro.estado_procesamiento = "descartada"
    bitacora.registrar(
        db, "DESCARTAR_INSCRIPCION", "ok", admin_documento,
        recurso=f"inscripcion:{id_inscripcion}", ip=ip,
    )
    db.commit()
    return registro


def prellenado(db: Session, admin_documento: str, id_inscripcion: int) -> dict:
    """Datos de una respuesta del formulario listos para el formulario de registro manual.

    Usa el mismo mapeo que la importacion; lo que no se reconoce (catalogos, telefono)
    se deja vacio y se informa en `pendientes` para que el administrador lo complete.
    """
    registro = formularios.obtener(db, id_inscripcion)
    if registro is None:
        raise NoEncontrado("Inscripcion no encontrada")
    d = mapeo.mapear_fila(registro.datos or {})
    pendientes: list[str] = []

    def catalogo(clave, buscar, etiqueta, atributo):
        valor = d.get(clave)
        if not valor:
            return None
        encontrado = buscar(db, valor)
        if encontrado is None:
            pendientes.append(f"{etiqueta} no está en el catálogo: {valor}")
            return None
        return getattr(encontrado, atributo)

    nacimiento = mapeo.parsear_fecha(d.get("fecha_nacimiento"))
    localidad = mapeo.localidad(d.get("localidad"))
    if d.get("localidad") and localidad is None:
        pendientes.append(f"Localidad no reconocida: {d['localidad']}")
    try:
        telefono = limpiar_telefono(d.get("telefono"))
    except ValueError:
        telefono = None
        pendientes.append(f"Teléfono inválido: {d.get('telefono')}")
    correo = d.get("correo")
    if correo and not mapeo.correo_valido(correo):
        pendientes.append(f"Correo inválido: {correo}")
        correo = None
    bautizado, comunion = mapeo.sacramentos(d.get("sacramentos"))
    tipo = mapeo.tipo_documento(d.get("tipo_documento")) if d.get("tipo_documento") else None
    mensaje_documento = error_documento(tipo, d.get("documento"))
    if mensaje_documento:
        pendientes.append(f"Documento: {mensaje_documento}")
    nombre_programa = d.get("programa") or settings.programa_inscripcion
    programa = catalogos.programa_por_nombre(db, nombre_programa)
    if programa is None:
        pendientes.append(f"Programa no está en el catálogo: {nombre_programa}")
    pendientes += [
        f"Revisa: {m}" for m in coherencia.incoherencias(tipo, nacimiento, bautizado, comunion)
    ]

    bitacora.registrar(
        db, "CONSULTAR_INSCRIPCION", "ok", admin_documento,
        recurso=f"inscripcion:{id_inscripcion}", ip=None, detalle="prellenado de registro",
    )
    db.commit()
    return {
        "tipo_identificacion": tipo,
        "programas": [programa.id_programa] if programa else [],
        "numero_identificacion": limpiar_documento(d.get("documento"))[:16] or None,
        "nombres": d.get("nombres"),
        "apellidos": d.get("apellidos"),
        "fecha_nacimiento": nacimiento.isoformat() if nacimiento else None,
        "autoriza_tratamiento_datos": mapeo.es_si(d.get("autorizacion")),
        "telefono": telefono,
        "correo": correo,
        "direccion": d.get("direccion"),
        "localidad": localidad.value if localidad else None,
        "barrio": d.get("barrio"),
        "estrato_socioeconomico": mapeo.estrato(d.get("estrato")),
        "id_eps": catalogo("eps", catalogos.buscar_eps, "EPS", "id_eps"),
        "id_religion": catalogo("religion", catalogos.buscar_religion, "Religión", "id_religion"),
        "id_institucion": catalogo("colegio", catalogos.buscar_institucion, "Colegio", "id_institucion"),
        "bautizado": bautizado,
        "primera_comunion": comunion,
        "grado": d.get("grado"),
        "foto_url": d.get("foto"),
        "boletin_url": d.get("boletin"),
        "pendientes": pendientes,
    }


def acudientes_de_inscripcion(db: Session, admin_documento: str, documento: str) -> dict:
    """Acudientes que trajo la ultima respuesta del formulario y que aun no estan vinculados.

    Sirve para vincularlos desde la ficha con los datos precargados cuando el
    importador no pudo hacerlo (documento invalido, nombre distinto, etc.).
    """
    if personas.obtener_persona(db, documento) is None:
        raise NoEncontrado("Beneficiario no encontrado")
    registro = formularios.ultima_de(db, documento)
    if registro is None:
        return {"id_inscripcion": None, "acudientes": []}
    vinculados = {a["numero_identificacion"] for a in acudientes_repo.listar(db, documento)}
    d = mapeo.mapear_fila(registro.datos or {})
    resultado = []
    for clave, etiqueta in (("acudiente1", "Acudiente principal"), ("acudiente2", "Segundo acudiente")):
        nombres = d.get(f"{clave}_nombres")
        apellidos = d.get(f"{clave}_apellidos")
        crudo = d.get(f"{clave}_documento")
        if not nombres and not apellidos and not crudo:
            continue
        numero = limpiar_documento(crudo)
        if numero in vinculados:
            continue
        problemas = []
        if not nombres or not apellidos:
            problemas.append("Faltan los nombres o los apellidos")
        mensaje = error_documento(mapeo.tipo_documento(d.get(f"{clave}_tipo_documento")), numero)
        if mensaje:
            problemas.append(f"Documento inválido: {mensaje}")
        elif numero == documento:
            problemas.append("El documento es el mismo del beneficiario")
        else:
            existente = personas.obtener_usuario(db, numero)
            if existente is not None and not _mismo_nombre(existente, nombres or "", apellidos or ""):
                problemas.append(
                    f"El documento {numero} ya está registrado a nombre de "
                    f"{existente.nombres} {existente.apellidos}"
                )
        telefono_crudo = d.get(f"{clave}_telefono")
        try:
            telefono = limpiar_telefono(telefono_crudo)
        except ValueError:
            telefono = None
            problemas.append(f"Teléfono inválido: {telefono_crudo}")
        correo = d.get(f"{clave}_correo")
        if correo and not mapeo.correo_valido(correo):
            problemas.append(f"Correo inválido: {correo}")
            correo = None
        resultado.append({
            "etiqueta": etiqueta,
            "vinculo": (d.get(f"{clave}_parentesco") or "")[:50],
            "tipo_identificacion": mapeo.tipo_documento(d.get(f"{clave}_tipo_documento")),
            "numero_identificacion": numero if DOC.match(numero) else "",
            "nombres": nombres or "",
            "apellidos": apellidos or "",
            "telefono": telefono or "",
            "correo": correo or "",
            "ocupacion": d.get(f"{clave}_ocupacion") or "",
            "problemas": problemas,
        })
    bitacora.registrar(
        db, "CONSULTAR_INSCRIPCION", "ok", admin_documento,
        recurso=f"inscripcion:{registro.id}", ip=None, detalle="acudientes para vincular",
    )
    db.commit()
    return {"id_inscripcion": registro.id, "acudientes": resultado}
