"""Consultas agregadas para el tablero de inicio (solo conteos y listas cortas)."""
from datetime import date

from sqlalchemy import case, exists, func, or_, select
from sqlalchemy.orm import Session

from app.models import (
    Curso,
    CursoPersona,
    EstadoPersonaHistorial,
    InscripcionFormulario,
    Persona,
    Programa,
    ProgramaPersona,
    Usuario,
)
from app.models.enums import EstadoProceso
from app.repositories.persona_repository import _estado_vigente

ZONA = "America/Bogota"


def total_beneficiarios(db: Session) -> int:
    return db.scalar(select(func.count()).select_from(Persona)) or 0


def por_estado(db: Session) -> dict[str, int]:
    estado = _estado_vigente().label("estado")
    sub = select(estado).select_from(Persona).subquery()
    filas = db.execute(select(sub.c.estado, func.count()).group_by(sub.c.estado)).all()
    return {(e.value if e is not None else "sin_estado"): n for e, n in filas}


def matriculados_sin_curso(db: Session) -> int:
    """Beneficiarios en estado matriculado que no tienen ninguna matricula (dato incoherente)."""
    estado = _estado_vigente().label("estado")
    sin_curso = ~exists().where(CursoPersona.numero_identificacion_persona == Persona.numero_identificacion)
    sub = select(estado).select_from(Persona).where(sin_curso).subquery()
    return db.scalar(
        select(func.count()).select_from(sub).where(sub.c.estado == EstadoProceso.matriculado)
    ) or 0


def menores(db: Session, hoy: date) -> int:
    limite = date(hoy.year - 18, hoy.month, min(hoy.day, 28))
    return db.scalar(
        select(func.count()).select_from(Persona).where(Persona.fecha_nacimiento > limite)
    ) or 0


def nuevos_desde(db: Session, desde: date) -> int:
    """Beneficiarios cuyo primer estado se registro desde la fecha dada."""
    primero = (
        select(func.min(EstadoPersonaHistorial.fecha_estado).label("f"))
        .group_by(EstadoPersonaHistorial.numero_identificacion)
        .subquery()
    )
    return db.scalar(select(func.count()).select_from(primero).where(primero.c.f >= desde)) or 0


def por_programa(db: Session) -> list[tuple[str, int]]:
    return db.execute(
        select(Programa.nombre, func.count(ProgramaPersona.id_programa_persona))
        .join(ProgramaPersona, ProgramaPersona.id_programa == Programa.id_programa, isouter=True)
        .group_by(Programa.nombre)
        .order_by(Programa.nombre)
    ).all()


def _fecha_inscripcion():
    return func.timezone(
        ZONA,
        func.coalesce(InscripcionFormulario.fecha_respuesta, InscripcionFormulario.fecha_importacion),
    )


def inscripciones_por_mes(db: Session, desde: date) -> dict[date, int]:
    mes = func.date_trunc("month", _fecha_inscripcion()).label("mes")
    filas = db.execute(
        select(mes, func.count()).where(_fecha_inscripcion() >= desde).group_by(mes)
    ).all()
    return {m.date(): n for m, n in filas}


def inscripciones_por_estado(db: Session) -> dict[str, int]:
    filas = db.execute(
        select(InscripcionFormulario.estado_procesamiento, func.count()).group_by(
            InscripcionFormulario.estado_procesamiento
        )
    ).all()
    return dict(filas)


def ultimas_inscripciones(db: Session, limite: int = 5):
    return db.execute(
        select(InscripcionFormulario, Usuario.nombres, Usuario.apellidos)
        .join(
            Usuario,
            Usuario.numero_identificacion == InscripcionFormulario.numero_identificacion,
            isouter=True,
        )
        .order_by(InscripcionFormulario.fecha_importacion.desc(), InscripcionFormulario.id.desc())
        .limit(limite)
    ).all()


def total_matriculas(db: Session) -> int:
    return db.scalar(select(func.count()).select_from(CursoPersona)) or 0


def cursos_vigentes(db: Session, hoy: date) -> int:
    return db.scalar(
        select(func.count())
        .select_from(Curso)
        .where(
            or_(Curso.fecha_inicio.is_(None), Curso.fecha_inicio <= hoy),
            or_(Curso.fecha_fin.is_(None), Curso.fecha_fin >= hoy),
        )
    ) or 0


def total_cursos(db: Session) -> int:
    return db.scalar(select(func.count()).select_from(Curso)) or 0


def proximos_cursos(db: Session, hoy: date, limite: int = 4):
    matriculados = (
        select(func.count())
        .select_from(CursoPersona)
        .where(CursoPersona.id_curso == Curso.id_curso)
        .correlate(Curso)
        .scalar_subquery()
    )
    return db.execute(
        select(Curso, Programa.nombre, matriculados.label("matriculados"))
        .join(Programa, Programa.id_programa == Curso.id_programa)
        .where(or_(Curso.fecha_fin.is_(None), Curso.fecha_fin >= hoy))
        .order_by(Curso.fecha_inicio.asc().nulls_last(), Curso.nombre)
        .limit(limite)
    ).all()


def estadisticas_cursos(db: Session):
    """Una fila por curso con sus cifras de matricula, asistencia y resultados."""
    stats = (
        select(
            CursoPersona.id_curso.label("id_curso"),
            func.count().label("matriculados"),
            func.avg(CursoPersona.numero_asistencias).label("asistencia_promedio"),
            func.count(case((CursoPersona.aprobo.is_(True), 1))).label("aprobados"),
            func.count(case((CursoPersona.aprobo.is_(False), 1))).label("reprobados"),
            func.avg(CursoPersona.nota_definitiva).label("nota_promedio"),
        )
        .group_by(CursoPersona.id_curso)
        .subquery()
    )
    return db.execute(
        select(
            Curso,
            Programa.nombre,
            Usuario.nombres,
            Usuario.apellidos,
            func.coalesce(stats.c.matriculados, 0),
            stats.c.asistencia_promedio,
            func.coalesce(stats.c.aprobados, 0),
            func.coalesce(stats.c.reprobados, 0),
            stats.c.nota_promedio,
        )
        .join(Programa, Programa.id_programa == Curso.id_programa)
        .join(Usuario, Usuario.numero_identificacion == Curso.numero_identificacion_profesor)
        .join(stats, stats.c.id_curso == Curso.id_curso, isouter=True)
        .order_by(Curso.nombre)
    ).all()
