"""Profesores: datos, profesion, cursos que dicta y beneficiarios que acompana como preceptor."""
from datetime import date

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import Conflicto, NoEncontrado, ReglaNegocio
from app.core.textos import normalizar
from app.models import Profesor, Usuario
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
        "programas": sorted({c["programa"] for c in cursos}),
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
    bitacora.registrar(
        db, "CREAR_PROFESOR", "ok", admin.numero_identificacion, recurso=documento, ip=ip,
        detalle=f"{usuario.nombres} {usuario.apellidos}",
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
