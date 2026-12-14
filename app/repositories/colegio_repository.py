from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.textos import normalizar
from app.models import (
    AsociacionInstitucion,
    Barrio,
    Contacto,
    InscripcionFormulario,
    Institucion,
    Persona,
    Usuario,
)
from app.repositories.persona_repository import _estado_vigente


def _consulta():
    contactos = (
        select(func.count()).select_from(Contacto)
        .where(Contacto.id_institucion == Institucion.id_institucion)
        .correlate(Institucion).scalar_subquery()
    )
    beneficiarios = (
        select(func.count()).select_from(Persona)
        .where(Persona.id_institucion == Institucion.id_institucion)
        .correlate(Institucion).scalar_subquery()
    )
    return (
        select(
            Institucion, Barrio, AsociacionInstitucion,
            contactos.label("contactos"), beneficiarios.label("beneficiarios"),
        )
        .outerjoin(Barrio, Barrio.id_barrio == Institucion.id_barrio)
        .outerjoin(
            AsociacionInstitucion,
            AsociacionInstitucion.id_asociacion == Institucion.id_asociacion,
        )
    )


def listar(db: Session, q, localidad, id_asociacion, page: int, size: int):
    filtros = []
    if q:
        filtros.append(Institucion.nombre.ilike(f"%{q}%"))
    if localidad:
        filtros.append(Barrio.localidad == localidad)
    if id_asociacion:
        filtros.append(Institucion.id_asociacion == id_asociacion)
    total = db.scalar(
        select(func.count()).select_from(Institucion)
        .outerjoin(Barrio, Barrio.id_barrio == Institucion.id_barrio)
        .where(*filtros)
    )
    filas = db.execute(
        _consulta().where(*filtros).order_by(Institucion.nombre)
        .offset((page - 1) * size).limit(size)
    ).all()
    return total or 0, filas


def obtener(db: Session, id_institucion: int):
    return db.execute(_consulta().where(Institucion.id_institucion == id_institucion)).first()


def con_nombre(db: Session, nombre: str, excluir: int | None = None) -> Institucion | None:
    """Colegio con el mismo nombre, sin importar mayusculas ni tildes."""
    n = normalizar(nombre)
    for colegio in db.scalars(select(Institucion)):
        if colegio.id_institucion != excluir and normalizar(colegio.nombre) == n:
            return colegio
    return None


def asociacion_con_nombre(db: Session, nombre: str) -> AsociacionInstitucion:
    n = normalizar(nombre)
    for asociacion in db.scalars(select(AsociacionInstitucion)):
        if normalizar(asociacion.nombre) == n:
            return asociacion
    asociacion = AsociacionInstitucion(nombre=" ".join(nombre.split()))
    db.add(asociacion)
    db.flush()
    return asociacion


def contactos_de(db: Session, id_institucion: int) -> list[Contacto]:
    return list(db.scalars(
        select(Contacto).where(Contacto.id_institucion == id_institucion).order_by(Contacto.nombre)
    ))


def beneficiarios_de(db: Session, id_institucion: int):
    return db.execute(
        select(Persona, Usuario, _estado_vigente().label("estado"))
        .join(Usuario, Usuario.numero_identificacion == Persona.numero_identificacion)
        .where(Persona.id_institucion == id_institucion)
        .order_by(Usuario.apellidos, Usuario.nombres)
    ).all()


def inscripciones_con_persona(db: Session):
    """Respuestas del formulario ligadas a un beneficiario (sin duplicadas ni descartadas)."""
    return db.execute(
        select(InscripcionFormulario, Persona)
        .join(Persona, Persona.numero_identificacion == InscripcionFormulario.numero_identificacion)
        .where(InscripcionFormulario.estado_procesamiento.notin_(("duplicada", "descartada")))
    ).all()
