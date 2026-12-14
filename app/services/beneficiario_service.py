from datetime import date

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import Conflicto, NoEncontrado, ReglaNegocio
from app.models import Persona, Usuario
from app.models.enums import EstadoProceso
from app.repositories import catalogo_repository as catalogos
from app.repositories import formulario_repository as formularios
from app.repositories import persona_repository as repo
from app.repositories import profesor_repository as profesores
from app.schemas.beneficiario import BeneficiarioCreate, BeneficiarioUpdate
from app.services import auditoria_service as bitacora
from app.schemas.validadores import error_documento
from app.services import coherencia

E = EstadoProceso

TRANSICIONES = {
    E.aspirante: {E.admitido, E.no_admitido},
    E.admitido: {E.matriculado, E.retirado},
    E.no_admitido: {E.aspirante},
    E.matriculado: {E.egresado, E.retirado},
    E.egresado: set(),
    E.retirado: {E.admitido},
}

CAMPOS_USUARIO = {"tipo_identificacion", "nombres", "apellidos"}
NO_NULOS = CAMPOS_USUARIO | {"autoriza_tratamiento_datos", "programas"}
CAMPOS_PERSONA = [
    "fecha_nacimiento", "direccion", "id_barrio", "correo", "telefono",
    "estrato_socioeconomico", "id_eps", "id_religion", "bautizado",
    "primera_comunion", "id_institucion", "grado", "subgrupo",
    "observaciones", "foto_url", "boletin_url",
    "autoriza_tratamiento_datos", "activo",
]


def _es_menor(nacimiento: date) -> bool:
    hoy = date.today()
    edad = hoy.year - nacimiento.year - (
        (hoy.month, hoy.day) < (nacimiento.month, nacimiento.day)
    )
    return edad < 18


def _ficha(persona: Persona, usuario: Usuario, estado) -> dict:
    ficha = {
        "numero_identificacion": usuario.numero_identificacion,
        "tipo_identificacion": usuario.tipo_identificacion,
        "nombres": usuario.nombres,
        "apellidos": usuario.apellidos,
        "estado": estado,
    }
    for campo in CAMPOS_PERSONA:
        ficha[campo] = getattr(persona, campo)
    return ficha


def _ficha_de(db: Session, documento: str) -> dict:
    fila = repo.obtener(db, documento)
    if fila is None:
        raise NoEncontrado("Beneficiario no encontrado")
    ficha = _ficha(*fila)
    ficha["programas"] = [
        {"id_programa": i, "nombre": n} for i, n in repo.programas_de(db, [documento])[documento]
    ]
    actual = profesores.preceptor_actual_con_nombre(db, documento)
    ficha["preceptor"] = (
        {
            "numero_identificacion": actual[1].numero_identificacion,
            "nombres": actual[1].nombres,
            "apellidos": actual[1].apellidos,
            "desde": actual[0].fecha_inicio,
        }
        if actual else None
    )
    return ficha


def _validar_programas(db: Session, ids) -> set[int]:
    pedidos = set(ids)
    if not pedidos:
        raise ReglaNegocio("Elige al menos un programa")
    if repo.programas_existentes(db, pedidos) != pedidos:
        raise ReglaNegocio("Alguno de los programas elegidos no existe")
    return pedidos


def _guardar(db: Session) -> None:
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise ReglaNegocio(
            "Datos invalidos: revise el documento y las referencias "
            "(barrio, EPS, religion, institucion)"
        )


def listar(db: Session, admin: Usuario, q, estado, id_programa, page, size, ip, revision=False):
    total, filas = repo.listar(db, q, estado, id_programa, page, size, revision)
    documentos = [u.numero_identificacion for _, u, _ in filas]
    conteos = repo.conteos(db, documentos)
    programas = repo.programas_de(db, documentos)
    items = [
        {
            "numero_identificacion": u.numero_identificacion,
            "tipo_identificacion": u.tipo_identificacion,
            "nombres": u.nombres,
            "apellidos": u.apellidos,
            "grado": p.grado,
            "estado": e,
            "acudientes": conteos[u.numero_identificacion][0],
            "cursos": conteos[u.numero_identificacion][1],
            "programas": [n for _, n in programas[u.numero_identificacion]],
            "alertas": coherencia.alertas(
                tipo=u.tipo_identificacion, nacimiento=p.fecha_nacimiento,
                bautizado=p.bautizado, primera_comunion=p.primera_comunion,
                autoriza=p.autoriza_tratamiento_datos, estado=e,
                acudientes=conteos[u.numero_identificacion][0],
                cursos=conteos[u.numero_identificacion][1],
                programas=len(programas[u.numero_identificacion]),
            ),
        }
        for p, u, e in filas
    ]
    bitacora.registrar(
        db, "LISTAR_BENEFICIARIOS", "ok", admin.numero_identificacion,
        ip=ip, detalle=f"pagina {page}",
    )
    db.commit()
    return {"total": total, "page": page, "size": size, "items": items}


def consultar(db: Session, admin: Usuario, documento: str, ip):
    ficha = _ficha_de(db, documento)
    bitacora.registrar(
        db, "CONSULTAR_BENEFICIARIO", "ok", admin.numero_identificacion,
        recurso=documento, ip=ip,
    )
    db.commit()
    return ficha


def _nacimiento_valido(nacimiento: date) -> None:
    # Nadie que se inscribe puede haber nacido este anio (ni en el futuro)
    if nacimiento >= date(date.today().year, 1, 1):
        raise ReglaNegocio("La fecha de nacimiento debe ser de un año anterior al actual")


def _coherente(tipo, nacimiento, bautizado, primera_comunion) -> None:
    # Mismas reglas que el importador; aqui no se deja guardar hasta corregirlo
    motivos = coherencia.incoherencias(tipo, nacimiento, bautizado, primera_comunion)
    if motivos:
        raise ReglaNegocio(". ".join(motivos))


def _resolver_barrio(db: Session, campos: dict) -> None:
    """Convierte localidad + nombre del barrio en id_barrio, creando el barrio si no existe."""
    if "barrio" not in campos and "localidad" not in campos:
        return
    nombre = (campos.pop("barrio", None) or "").strip()
    localidad = campos.pop("localidad", None)
    if not nombre and localidad is None:
        campos.setdefault("id_barrio", None)
        return
    if not nombre or localidad is None:
        raise ReglaNegocio("Indica la localidad y el barrio, o deja los dos vacíos")
    campos["id_barrio"] = catalogos.obtener_o_crear_barrio(db, nombre, localidad).id_barrio


def registrar(db: Session, admin: Usuario, datos: BeneficiarioCreate, ip):
    if repo.obtener_usuario(db, datos.numero_identificacion) is not None:
        raise Conflicto("Ya existe una persona con ese documento")
    _nacimiento_valido(datos.fecha_nacimiento)
    _coherente(
        datos.tipo_identificacion, datos.fecha_nacimiento,
        datos.bautizado, datos.primera_comunion,
    )
    if _es_menor(datos.fecha_nacimiento) and not datos.autoriza_tratamiento_datos:
        raise ReglaNegocio(
            "Para un menor se exige la autorizacion de tratamiento de datos "
            "del representante legal"
        )
    programas = _validar_programas(db, datos.programas)
    campos = datos.model_dump(exclude={"programas"})
    _resolver_barrio(db, campos)
    datos_usuario = {
        k: campos.pop(k)
        for k in ("numero_identificacion", "tipo_identificacion", "nombres", "apellidos")
    }
    repo.crear(db, datos_usuario, campos)
    for id_programa in programas:
        repo.agregar_programa(db, datos.numero_identificacion, id_programa)
    bitacora.registrar(
        db, "CREAR_BENEFICIARIO", "ok", admin.numero_identificacion,
        recurso=datos.numero_identificacion, ip=ip,
    )
    # Si habia respuestas del formulario esperando por este documento, quedan atendidas
    for pendiente in formularios.pendientes_de(db, datos.numero_identificacion):
        formularios.marcar_atendida(pendiente, "Resuelta al registrar el beneficiario manualmente")
        bitacora.registrar(
            db, "ATENDER_INSCRIPCION", "ok", admin.numero_identificacion,
            recurso=f"inscripcion:{pendiente.id}", ip=ip, detalle="automatica al registrar",
        )
    _guardar(db)
    return _ficha_de(db, datos.numero_identificacion)


def _cambiar_programas(db: Session, documento: str, nuevos: set[int]) -> None:
    actuales = {i for i, _ in repo.programas_de(db, [documento])[documento]}
    for id_programa in actuales - nuevos:
        # No se puede sacar de un programa mientras este matriculado en cursos de ese programa
        if repo.tiene_cursos_en_programa(db, documento, id_programa):
            nombre = dict(repo.programas_de(db, [documento])[documento])[id_programa]
            raise ReglaNegocio(
                f"No se puede quitar el programa {nombre}: está matriculado en cursos de ese programa"
            )
        repo.quitar_programa(db, documento, id_programa)
    for id_programa in nuevos - actuales:
        repo.agregar_programa(db, documento, id_programa)


def actualizar(db: Session, admin: Usuario, documento: str, datos: BeneficiarioUpdate, ip):
    persona = repo.obtener_persona(db, documento)
    usuario = repo.obtener_usuario(db, documento)
    if persona is None or usuario is None:
        raise NoEncontrado("Beneficiario no encontrado")
    cambios = datos.model_dump(exclude_unset=True)
    if not cambios:
        raise ReglaNegocio("No se envio ningun cambio")
    campos_cambiados = ", ".join(sorted(cambios))
    for campo in NO_NULOS & cambios.keys():
        if cambios[campo] is None:
            raise ReglaNegocio(f"El campo {campo} no puede quedar vacio")
    nacimiento = cambios.get("fecha_nacimiento")
    if nacimiento is not None:
        _nacimiento_valido(nacimiento)
    # Se valida el resultado final (lo que cambia + lo que ya tenia)
    final = lambda campo, actual: cambios[campo] if campo in cambios else actual
    # Si cambia el tipo de documento, el numero actual debe cumplir la regla del nuevo tipo
    if cambios.get("tipo_identificacion", usuario.tipo_identificacion) != usuario.tipo_identificacion:
        mensaje = error_documento(cambios["tipo_identificacion"], documento)
        if mensaje:
            raise ReglaNegocio(mensaje)
    _coherente(
        final("tipo_identificacion", usuario.tipo_identificacion),
        final("fecha_nacimiento", persona.fecha_nacimiento),
        final("bautizado", persona.bautizado),
        final("primera_comunion", persona.primera_comunion),
    )
    _resolver_barrio(db, cambios)
    if "programas" in cambios:
        _cambiar_programas(db, documento, _validar_programas(db, cambios.pop("programas")))
    for campo, valor in cambios.items():
        setattr(usuario if campo in CAMPOS_USUARIO else persona, campo, valor)
    bitacora.registrar(
        db, "ACTUALIZAR_BENEFICIARIO", "ok", admin.numero_identificacion,
        recurso=documento, ip=ip, detalle="campos: " + campos_cambiados,
    )
    _guardar(db)
    return _ficha_de(db, documento)


def cambiar_estado(
    db: Session, admin: Usuario, documento: str, nuevo: EstadoProceso,
    observaciones: str | None, ip,
):
    persona = repo.obtener_persona(db, documento)
    if persona is None:
        raise NoEncontrado("Beneficiario no encontrado")
    actual = repo.estado_vigente_de(db, documento) or E.aspirante
    motivo = None
    if nuevo not in TRANSICIONES[actual]:
        motivo = f"Transicion no valida: {actual.value} a {nuevo.value}"
    elif (
        nuevo == E.admitido
        and persona.fecha_nacimiento is not None
        and _es_menor(persona.fecha_nacimiento)
        and not repo.tiene_acudiente(db, documento)
    ):
        motivo = "Un menor solo se admite con un acudiente vinculado"
    elif nuevo == E.matriculado and not repo.tiene_matriculas(db, documento):
        # Matriculado significa que ya esta inscrito en al menos un curso
        motivo = "Para marcarlo como matriculado primero debe estar inscrito en al menos un curso"
    if motivo:
        bitacora.registrar(
            db, "CAMBIAR_ESTADO", "rechazado", admin.numero_identificacion,
            recurso=documento, ip=ip, detalle=motivo,
        )
        db.commit()
        raise ReglaNegocio(motivo)
    repo.agregar_estado(db, documento, nuevo, observaciones)
    bitacora.registrar(
        db, "CAMBIAR_ESTADO", "ok", admin.numero_identificacion,
        recurso=documento, ip=ip, detalle=f"{actual.value} a {nuevo.value}",
    )
    db.commit()
    return _ficha_de(db, documento)


def historial(db: Session, admin: Usuario, documento: str, ip):
    if repo.obtener_persona(db, documento) is None:
        raise NoEncontrado("Beneficiario no encontrado")
    filas = repo.historial(db, documento)
    bitacora.registrar(
        db, "CONSULTAR_HISTORIAL", "ok", admin.numero_identificacion,
        recurso=documento, ip=ip,
    )
    db.commit()
    return filas
