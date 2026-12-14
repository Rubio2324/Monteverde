from datetime import date

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.models import (
    Acudiente,
    Administrador,
    Curso,
    CursoPersona,
    Persona,
    PreceptorPersona,
    Profesion,
    Profesor,
    Programa,
    Rol,
    Usuario,
    UsuarioRol,
)
from app.repositories.persona_repository import _estado_vigente


def vigente(hoy: date):
    return or_(Curso.fecha_fin.is_(None), Curso.fecha_fin >= hoy)


def resumen(db: Session, hoy: date) -> dict[str, dict]:
    """Por profesor: profesion, programas, cursos, cursos vigentes y preceptuados actuales."""
    datos: dict[str, dict] = {}
    for p, profesion in db.execute(
        select(Profesor, Profesion.nombre).outerjoin(
            Profesion, Profesion.id_profesion == Profesor.id_profesion
        )
    ).all():
        datos[p.numero_identificacion] = {
            "profesion": profesion, "programas": set(), "cursos": 0,
            "cursos_vigentes": 0, "preceptuados": 0,
        }
    for curso, programa in db.execute(
        select(Curso, Programa.nombre).join(Programa, Programa.id_programa == Curso.id_programa)
    ).all():
        d = datos.get(curso.numero_identificacion_profesor)
        if d is None:
            continue
        d["cursos"] += 1
        # El programa del profesor sale de los cursos que da hoy (no hay campo propio)
        if curso.fecha_fin is None or curso.fecha_fin >= hoy:
            d["cursos_vigentes"] += 1
            d["programas"].add(programa)
    for preceptor, total in db.execute(
        select(PreceptorPersona.id_preceptor, func.count())
        .where(PreceptorPersona.fecha_fin.is_(None))
        .group_by(PreceptorPersona.id_preceptor)
    ).all():
        if preceptor in datos:
            datos[preceptor]["preceptuados"] = total
    return datos


def obtener(db: Session, documento: str):
    return db.execute(
        select(Profesor, Usuario, Profesion.nombre)
        .join(Usuario, Usuario.numero_identificacion == Profesor.numero_identificacion)
        .outerjoin(Profesion, Profesion.id_profesion == Profesor.id_profesion)
        .where(Profesor.numero_identificacion == documento)
    ).first()


def cursos_de(db: Session, documento: str):
    matriculados = (
        select(func.count()).select_from(CursoPersona)
        .where(CursoPersona.id_curso == Curso.id_curso)
        .correlate(Curso).scalar_subquery()
    )
    return db.execute(
        select(Curso, Programa.nombre, matriculados)
        .join(Programa, Programa.id_programa == Curso.id_programa)
        .where(Curso.numero_identificacion_profesor == documento)
        .order_by(Curso.fecha_fin.desc().nulls_first(), Curso.nombre)
    ).all()


def preceptuados_de(db: Session, documento: str):
    return db.execute(
        select(PreceptorPersona, Usuario, _estado_vigente().label("estado"))
        .join(Persona, Persona.numero_identificacion == PreceptorPersona.numero_identificacion_persona)
        .join(Usuario, Usuario.numero_identificacion == Persona.numero_identificacion)
        .where(PreceptorPersona.id_preceptor == documento)
        .order_by(PreceptorPersona.fecha_fin.desc().nulls_first(), Usuario.apellidos)
    ).all()


def contar_cursos(db: Session, documento: str, hoy: date | None = None) -> int:
    filtros = [Curso.numero_identificacion_profesor == documento]
    if hoy:
        filtros.append(vigente(hoy))
    return db.scalar(select(func.count()).select_from(Curso).where(*filtros)) or 0


def contar_preceptuados(db: Session, documento: str, solo_actuales: bool) -> int:
    filtros = [PreceptorPersona.id_preceptor == documento]
    if solo_actuales:
        filtros.append(PreceptorPersona.fecha_fin.is_(None))
    return db.scalar(select(func.count()).select_from(PreceptorPersona).where(*filtros)) or 0


def profesion_con_nombre(db: Session, nombre: str, normalizar) -> Profesion:
    n = normalizar(nombre)
    for profesion in db.scalars(select(Profesion)):
        if normalizar(profesion.nombre) == n:
            return profesion
    profesion = Profesion(nombre=" ".join(nombre.split()))
    db.add(profesion)
    db.flush()
    return profesion


def rol(db: Session, nombre: str) -> Rol | None:
    return db.scalar(select(Rol).filter_by(nombre=nombre))


def asignar_rol(db: Session, documento: str, nombre: str) -> None:
    r = rol(db, nombre)
    if r is not None and db.get(UsuarioRol, (documento, r.id_rol)) is None:
        db.add(UsuarioRol(numero_identificacion=documento, id_rol=r.id_rol))
        db.flush()


def quitar_rol(db: Session, documento: str, nombre: str) -> None:
    r = rol(db, nombre)
    fila = db.get(UsuarioRol, (documento, r.id_rol)) if r else None
    if fila is not None:
        db.delete(fila)
        db.flush()


def usuario_libre(db: Session, documento: str) -> bool:
    """True si el usuario no es beneficiario, acudiente, administrador ni tiene otros roles."""
    return (
        db.get(Persona, documento) is None
        and db.get(Acudiente, documento) is None
        and db.get(Administrador, documento) is None
        and db.scalar(select(func.count()).select_from(UsuarioRol).where(
            UsuarioRol.numero_identificacion == documento
        )) == 0
    )


def preceptor_actual(db: Session, documento_persona: str) -> PreceptorPersona | None:
    """Acompanamiento vigente (sin fecha de fin) de un beneficiario."""
    return db.scalar(
        select(PreceptorPersona).where(
            PreceptorPersona.numero_identificacion_persona == documento_persona,
            PreceptorPersona.fecha_fin.is_(None),
        )
    )


def preceptor_actual_con_nombre(db: Session, documento_persona: str):
    return db.execute(
        select(PreceptorPersona, Usuario)
        .join(Usuario, Usuario.numero_identificacion == PreceptorPersona.id_preceptor)
        .where(
            PreceptorPersona.numero_identificacion_persona == documento_persona,
            PreceptorPersona.fecha_fin.is_(None),
        )
    ).first()


def inscripciones_con_persona(db: Session):
    from app.models import InscripcionFormulario

    return db.execute(
        select(InscripcionFormulario, Persona)
        .join(Persona, Persona.numero_identificacion == InscripcionFormulario.numero_identificacion)
        .where(InscripcionFormulario.estado_procesamiento.notin_(("duplicada", "descartada")))
    ).all()


def preceptores_activos(db: Session):
    return db.execute(
        select(Profesor, Usuario)
        .join(Usuario, Usuario.numero_identificacion == Profesor.numero_identificacion)
        .where(Profesor.es_preceptor.is_(True), Profesor.estado == "activo")
        .order_by(Usuario.nombres, Usuario.apellidos)
    ).all()
