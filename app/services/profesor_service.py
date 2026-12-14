"""Profesores: datos, profesion, cursos que dicta y beneficiarios que acompana como preceptor."""
from datetime import date

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import Conflicto, NoEncontrado, ReglaNegocio
from app.core.textos import normalizar
from app.adapters import formulario_mapeo as mapeo
from app.models import Persona, PreceptorPersona, Profesor, Usuario
from app.repositories import profesor_repository as repo
from app.schemas.profesor import ProfesorCreate, ProfesorIn
from app.schemas.validadores import error_documento
from app.services import auditoria_service as bitacora


def _mismo_nombre(usuario: Usuario, nombres: str, apellidos: str) -> bool:
    return normalizar(f"{usuario.nombres} {usuario.apellidos}") == normalizar(f"{nombres} {apellidos}")


def _detalle(db: Session, documento: str) -> dict:
    fila = repo.obtener(db, documento)
    if fila is None:
        raise NoEncontrado("Profesor no encontrado")
    profesor, usuario, profesion = fila
    hoy = date.today()
    cursos = [
        {
            "id_curso": c.id_curso, "nombre": c.nombre, "programa": programa, "dia": c.dia,
            "hora_inicio": c.hora_inicio, "hora_fin": c.hora_fin,
            "fecha_inicio": c.fecha_inicio, "fecha_fin": c.fecha_fin,
            "matriculados": matriculados,
            "vigente": c.fecha_fin is None or c.fecha_fin >= hoy,
        }
        for c, programa, matriculados in repo.cursos_de(db, documento)
    ]
    return {
        "numero_identificacion": usuario.numero_identificacion,
        "tipo_identificacion": usuario.tipo_identificacion,
        "nombres": usuario.nombres,
        "apellidos": usuario.apellidos,
        "correo": profesor.correo,
        "id_profesion": profesor.id_profesion,
        "profesion": profesion,
        "universidad_graduacion": profesor.universidad_graduacion,
        "grado_profesion": profesor.grado_profesion,
        "es_preceptor": profesor.es_preceptor,
        "estado": profesor.estado,
        # El programa del profesor sale de los cursos vigentes que da
        "programas": sorted({c["programa"] for c in cursos if c["vigente"]}),
        "cursos": cursos,
        "preceptuados": [
            {
                "numero_identificacion": u.numero_identificacion, "nombres": u.nombres,
                "apellidos": u.apellidos, "estado": e,
                "fecha_inicio": pp.fecha_inicio, "fecha_fin": pp.fecha_fin,
            }
            for pp, u, e in repo.preceptuados_de(db, documento)
        ],
    }


def _guardar(db: Session) -> None:
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise ReglaNegocio("Datos inválidos: revisa la profesión")


def _texto(valor) -> str | None:
    return (valor or "").strip() or None


def _aplicar(db: Session, profesor: Profesor, usuario: Usuario, datos: ProfesorIn) -> None:
    usuario.tipo_identificacion = datos.tipo_identificacion
    usuario.nombres = " ".join(datos.nombres.split())
    usuario.apellidos = " ".join(datos.apellidos.split())
    profesor.correo = _texto(datos.correo)
    if _texto(datos.nueva_profesion):
        profesor.id_profesion = repo.profesion_con_nombre(db, datos.nueva_profesion, normalizar).id_profesion
    else:
        profesor.id_profesion = datos.id_profesion
    profesor.universidad_graduacion = _texto(datos.universidad_graduacion)
    profesor.grado_profesion = _texto(datos.grado_profesion)
    profesor.es_preceptor = datos.es_preceptor
    profesor.estado = datos.estado


def listar(db: Session) -> list[dict]:
    """Todos los profesores (el editor de cursos y la vista de Profesores usan esta lista)."""
    datos = repo.resumen(db, date.today())
    from app.repositories import curso_repository  # lista ordenada por apellidos

    resultado = []
    for p, u in curso_repository.listar_profesores(db):
        extra = datos.get(p.numero_identificacion, {})
        resultado.append({
            "numero_identificacion": u.numero_identificacion,
            "tipo_identificacion": u.tipo_identificacion,
            "nombres": u.nombres,
            "apellidos": u.apellidos,
            "correo": p.correo,
            "es_preceptor": p.es_preceptor,
            "estado": p.estado,
            "profesion": extra.get("profesion"),
            "programas": sorted(extra.get("programas", ())),
            "cursos": extra.get("cursos", 0),
            "cursos_vigentes": extra.get("cursos_vigentes", 0),
            "preceptuados": extra.get("preceptuados", 0),
        })
    return resultado


def consultar(db: Session, admin: Usuario, documento: str, ip) -> dict:
    detalle = _detalle(db, documento)
    bitacora.registrar(
        db, "CONSULTAR_PROFESOR", "ok", admin.numero_identificacion, recurso=documento, ip=ip
    )
    db.commit()
    return detalle


def crear(db: Session, admin: Usuario, datos: ProfesorCreate, ip) -> dict:
    documento = datos.numero_identificacion
    if db.get(Profesor, documento) is not None:
        raise Conflicto("Ya hay un profesor con ese documento")
    usuario = db.get(Usuario, documento)
    if usuario is not None and not _mismo_nombre(usuario, datos.nombres, datos.apellidos):
        raise Conflicto(
            f"El documento {documento} ya está registrado a nombre de "
            f"{usuario.nombres} {usuario.apellidos}"
        )
    if usuario is None:
        # Sin contrasena: la cuenta para ingresar al sistema se habilita aparte
        usuario = Usuario(
            numero_identificacion=documento, tipo_identificacion=datos.tipo_identificacion,
            nombres=datos.nombres, apellidos=datos.apellidos, password_hash=None, estado="inactivo",
        )
        db.add(usuario)
        db.flush()
    profesor = Profesor(numero_identificacion=documento)
    _aplicar(db, profesor, usuario, datos)
    db.add(profesor)
    db.flush()
    repo.asignar_rol(db, documento, "Profesor")
    detalle = f"{usuario.nombres} {usuario.apellidos}"
    if datos.asignar_pendiente:
        profesor.es_preceptor = True
        asignados = _asignar_mencion(db, datos.asignar_pendiente, documento)
        detalle += f"; preceptor de {asignados} beneficiarios del formulario ({datos.asignar_pendiente})"
    bitacora.registrar(
        db, "CREAR_PROFESOR", "ok", admin.numero_identificacion, recurso=documento, ip=ip,
        detalle=detalle,
    )
    _guardar(db)
    return _detalle(db, documento)


def actualizar(db: Session, admin: Usuario, documento: str, datos: ProfesorIn, ip) -> dict:
    profesor = db.get(Profesor, documento)
    if profesor is None:
        raise NoEncontrado("Profesor no encontrado")
    usuario = db.get(Usuario, documento)
    if datos.tipo_identificacion != usuario.tipo_identificacion:
        mensaje = error_documento(datos.tipo_identificacion, documento)
        if mensaje:
            raise ReglaNegocio(mensaje)
    if datos.estado == "inactivo" and profesor.estado != "inactivo":
        vigentes = repo.contar_cursos(db, documento, date.today())
        if vigentes:
            raise ReglaNegocio(
                f"Tiene {vigentes} {'curso vigente' if vigentes == 1 else 'cursos vigentes'}: "
                "asígnalos a otro profesor antes de inactivarlo"
            )
    if not datos.es_preceptor and profesor.es_preceptor:
        actuales = repo.contar_preceptuados(db, documento, solo_actuales=True)
        if actuales:
            raise ReglaNegocio(
                f"Acompaña a {actuales} {'beneficiario' if actuales == 1 else 'beneficiarios'} como "
                "preceptor: asígnales otro preceptor antes de quitarle ese papel"
            )
    if datos.estado == "inactivo" and repo.contar_preceptuados(db, documento, solo_actuales=True):
        raise ReglaNegocio("Acompaña beneficiarios como preceptor: asígnales otro antes de inactivarlo")
    antes = profesor.estado
    _aplicar(db, profesor, usuario, datos)
    bitacora.registrar(
        db, "ACTUALIZAR_PROFESOR", "ok", admin.numero_identificacion, recurso=documento, ip=ip,
        detalle=f"estado: {antes} -> {profesor.estado}" if antes != profesor.estado else None,
    )
    _guardar(db)
    return _detalle(db, documento)


def eliminar(db: Session, admin: Usuario, documento: str, ip) -> None:
    profesor = db.get(Profesor, documento)
    if profesor is None:
        raise NoEncontrado("Profesor no encontrado")
    if repo.contar_cursos(db, documento) or repo.contar_preceptuados(db, documento, solo_actuales=False):
        raise ReglaNegocio(
            "Tiene cursos o beneficiarios acompañados en su historial: inactívalo en vez de eliminarlo"
        )
    usuario = db.get(Usuario, documento)
    nombre = f"{usuario.nombres} {usuario.apellidos}"
    db.delete(profesor)
    db.flush()
    repo.quitar_rol(db, documento, "Profesor")
    # La cuenta de usuario solo se borra si no es tambien beneficiario, acudiente o administrador
    if repo.usuario_libre(db, documento):
        try:
            with db.begin_nested():
                db.delete(usuario)
                db.flush()
        except IntegrityError:
            pass
    bitacora.registrar(
        db, "ELIMINAR_PROFESOR", "ok", admin.numero_identificacion, recurso=documento, ip=ip,
        detalle=nombre,
    )
    _guardar(db)


# ------------------------------------------------------- preceptor de un beneficiario
def _preceptor_valido(db: Session, documento: str) -> Profesor:
    profesor = db.get(Profesor, documento)
    if profesor is None:
        raise NoEncontrado("Profesor no encontrado")
    if profesor.estado != "activo" or not profesor.es_preceptor:
        raise ReglaNegocio("Solo un profesor activo marcado como preceptor puede acompañar beneficiarios")
    return profesor


def _abrir(db: Session, documento_persona: str, documento_profesor: str) -> str | None:
    """Deja a documento_profesor como preceptor actual. Cierra el anterior; devuelve su nombre."""
    hoy = date.today()
    anterior = None
    actual = repo.preceptor_actual(db, documento_persona)
    if actual is not None:
        if actual.id_preceptor == documento_profesor:
            raise Conflicto("Ya es su preceptor")
        actual.fecha_fin = hoy
        u = db.get(Usuario, actual.id_preceptor)
        anterior = f"{u.nombres} {u.apellidos}"
    # La llave es (beneficiario, preceptor, fecha de inicio): si se cerro hoy mismo, se reabre
    mismo_dia = db.get(PreceptorPersona, (documento_persona, documento_profesor, hoy))
    if mismo_dia is not None:
        mismo_dia.fecha_fin = None
    else:
        db.add(PreceptorPersona(
            numero_identificacion_persona=documento_persona, id_preceptor=documento_profesor,
            fecha_inicio=hoy,
        ))
    db.flush()
    return anterior


def asignar_preceptuado(db: Session, admin: Usuario, documento: str, documento_persona: str, ip) -> dict:
    _preceptor_valido(db, documento)
    if db.get(Persona, documento_persona) is None:
        raise NoEncontrado("Beneficiario no encontrado")
    anterior = _abrir(db, documento_persona, documento)
    bitacora.registrar(
        db, "ASIGNAR_PRECEPTOR", "ok", admin.numero_identificacion, recurso=documento_persona, ip=ip,
        detalle=f"preceptor {documento}" + (f" (antes {anterior})" if anterior else ""),
    )
    _guardar(db)
    return {"anterior": anterior}


def terminar_preceptuado(db: Session, admin: Usuario, documento: str, documento_persona: str, ip) -> None:
    actual = repo.preceptor_actual(db, documento_persona)
    if actual is None or actual.id_preceptor != documento:
        raise NoEncontrado("Este profesor no acompaña hoy a ese beneficiario")
    actual.fecha_fin = date.today()
    bitacora.registrar(
        db, "TERMINAR_PRECEPTOR", "ok", admin.numero_identificacion, recurso=documento_persona, ip=ip,
        detalle=f"preceptor {documento}",
    )
    _guardar(db)


# ------------------------------------------ preceptores del formulario sin registrar
# Las opciones de la pregunta "Nombre de su preceptor" se mantienen a mano en Google Forms
def _mencion(registro) -> str | None:
    nombre = mapeo.mapear_fila(registro.datos or {}).get("preceptor")
    if not nombre or normalizar(nombre).startswith(("ninguno", "otro")):
        return None
    return " ".join(nombre.split())


def _nombre_de(usuario: Usuario) -> str:
    return normalizar(f"{usuario.nombres} {usuario.apellidos}")


def pendientes(db: Session) -> list[dict]:
    """Preceptores del formulario que no son un preceptor activo del sistema."""
    registrados = {_nombre_de(u) for _, u in repo.preceptores_activos(db)}
    grupos: dict[str, dict] = {}
    for registro, persona in repo.inscripciones_con_persona(db):
        nombre = _mencion(registro)
        if nombre is None or normalizar(nombre) in registrados:
            continue
        grupo = grupos.setdefault(normalizar(nombre), {"nombre": nombre, "respuestas": 0, "sin": set()})
        grupo["respuestas"] += 1
        if repo.preceptor_actual(db, persona.numero_identificacion) is None:
            grupo["sin"].add(persona.numero_identificacion)
    return sorted(
        (
            {"nombre": g["nombre"], "respuestas": g["respuestas"], "beneficiarios": len(g["sin"])}
            for g in grupos.values() if g["sin"]
        ),
        key=lambda g: (-g["beneficiarios"], g["nombre"]),
    )


def _asignar_mencion(db: Session, nombre: str, documento_profesor: str) -> int:
    """Pone de preceptor a los beneficiarios sin preceptor cuya respuesta trae ese nombre."""
    n = normalizar(nombre)
    asignados = set()
    for registro, persona in repo.inscripciones_con_persona(db):
        mencion = _mencion(registro)
        if (
            mencion and normalizar(mencion) == n
            and persona.numero_identificacion not in asignados
            and repo.preceptor_actual(db, persona.numero_identificacion) is None
        ):
            _abrir(db, persona.numero_identificacion, documento_profesor)
            asignados.add(persona.numero_identificacion)
    return len(asignados)


def asignar_pendiente(db: Session, admin: Usuario, nombre: str, documento: str, ip) -> dict:
    profesor = db.get(Profesor, documento)
    if profesor is None:
        raise NoEncontrado("Profesor no encontrado")
    if profesor.estado != "activo":
        raise ReglaNegocio("El profesor está inactivo")
    # Si lo eligieron como preceptor en el formulario, queda marcado como preceptor
    profesor.es_preceptor = True
    asignados = _asignar_mencion(db, nombre, documento)
    bitacora.registrar(
        db, "ASIGNAR_PRECEPTOR", "ok", admin.numero_identificacion, recurso=documento, ip=ip,
        detalle=f"{asignados} beneficiarios que eligieron «{nombre}» en el formulario",
    )
    _guardar(db)
    return {"asignados": asignados}


def nombres_para_formulario(db: Session) -> list[str]:
    """Opciones de la pregunta del preceptor: "Ninguno" y los preceptores activos."""
    return ["Ninguno"] + [f"{u.nombres} {u.apellidos}" for _, u in repo.preceptores_activos(db)]
