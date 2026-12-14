from datetime import datetime

from sqlalchemy import String, cast, exists, func, or_, select
from sqlalchemy.orm import Session

from app.models import InscripcionFormulario as Inscripcion
from app.models import Programa, ProgramaPersona


def existe(db: Session, id_respuesta: str) -> bool:
    return (
        db.scalar(select(Inscripcion.id).where(Inscripcion.id_respuesta == id_respuesta))
        is not None
    )


def guardar(
    db: Session, id_respuesta: str, fecha: datetime | None, datos: dict
) -> Inscripcion:
    registro = Inscripcion(
        id_respuesta=id_respuesta,
        fecha_respuesta=fecha,
        datos=datos,
        estado_procesamiento="pendiente",
    )
    db.add(registro)
    db.flush()
    return registro


def _del_programa(db: Session, id_programa: int):
    """Inscripciones de un programa: la respuesta lo eligio, o el beneficiario ya esta en el."""
    nombre = db.scalar(select(Programa.nombre).where(Programa.id_programa == id_programa)) or ""
    return or_(
        exists().where(
            ProgramaPersona.numero_identificacion_persona == Inscripcion.numero_identificacion,
            ProgramaPersona.id_programa == id_programa,
        ),
        # Respuesta guardada tal cual: {"... Programa al que se inscribe": "Juventus", ...}
        cast(Inscripcion.datos, String).ilike(f'%se inscribe": "{nombre}"%'),
    )


def listar(db: Session, estado: str | None, page: int, size: int, id_programa: int | None = None):
    filtros = [Inscripcion.estado_procesamiento == estado] if estado else []
    if id_programa:
        filtros.append(_del_programa(db, id_programa))
    total = db.scalar(select(func.count()).select_from(Inscripcion).where(*filtros))
    items = db.scalars(
        select(Inscripcion)
        .where(*filtros)
        .order_by(Inscripcion.id.desc())
        .offset((page - 1) * size)
        .limit(size)
    ).all()
    return total or 0, list(items)


def obtener(db: Session, id_inscripcion: int) -> Inscripcion | None:
    return db.get(Inscripcion, id_inscripcion)


PENDIENTES = ("revision", "error")


def pendientes_de(db: Session, documento: str) -> list[Inscripcion]:
    """Respuestas en revision o con error que corresponden a ese documento."""
    return list(
        db.scalars(
            select(Inscripcion).where(
                Inscripcion.numero_identificacion == documento,
                Inscripcion.estado_procesamiento.in_(PENDIENTES),
            )
        )
    )


def marcar_atendida(registro: Inscripcion, como: str) -> None:
    """Deja la respuesta como procesada conservando el motivo por el que se reviso."""
    motivo = registro.error
    registro.estado_procesamiento = "procesada"
    registro.error = f"{como}. Motivo original: {motivo}" if motivo else como


def ultima_de(db: Session, documento: str):
    """Ultima respuesta del formulario de un beneficiario (sin contar duplicadas ni descartadas)."""
    return db.scalar(
        select(Inscripcion)
        .where(
            Inscripcion.numero_identificacion == documento,
            Inscripcion.estado_procesamiento.notin_(("duplicada", "descartada")),
        )
        .order_by(Inscripcion.id.desc())
        .limit(1)
    )
