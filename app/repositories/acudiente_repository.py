from sqlalchemy import delete, exists, func, or_, select
from sqlalchemy.orm import Session, aliased

from app.models import Acudiente, AcudientePersona, Persona, ProgramaPersona, Usuario
from app.repositories.persona_repository import _estado_vigente


def _coincide(usuario, patron):
    return or_(
        usuario.numero_identificacion.ilike(patron),
        func.concat(usuario.nombres, " ", usuario.apellidos).ilike(patron),
    )


def listar_todos(db: Session, q: str | None, page: int, size: int, id_programa: int | None = None):
    """Acudientes paginados; la busqueda tambien encuentra al acudiente por el nombre de un hijo."""
    union = Usuario.numero_identificacion == Acudiente.numero_identificacion
    filtros = []
    if id_programa:
        # Acudientes con al menos un beneficiario a cargo en ese programa
        filtros.append(
            exists().where(
                AcudientePersona.id_acudiente == Acudiente.numero_identificacion,
                ProgramaPersona.numero_identificacion_persona
                == AcudientePersona.numero_identificacion_persona,
                ProgramaPersona.id_programa == id_programa,
            )
        )
    if q:
        patron = f"%{q}%"
        hijo = aliased(Usuario)
        filtros.append(
            or_(
                _coincide(Usuario, patron),
                exists().where(
                    AcudientePersona.id_acudiente == Acudiente.numero_identificacion,
                    hijo.numero_identificacion == AcudientePersona.numero_identificacion_persona,
                    _coincide(hijo, patron),
                ),
            )
        )
    total = db.scalar(
        select(func.count()).select_from(Acudiente).join(Usuario, union).where(*filtros)
    )
    filas = db.execute(
        select(Acudiente, Usuario)
        .join(Usuario, union)
        .where(*filtros)
        .order_by(Usuario.apellidos, Usuario.nombres)
        .offset((page - 1) * size)
        .limit(size)
    ).all()
    return total or 0, filas


def hijos_de(db: Session, ids_acudiente: list[str]) -> dict[str, list[dict]]:
    """Beneficiarios a cargo de cada acudiente, con su vinculo y estado actual."""
    resultado: dict[str, list[dict]] = {i: [] for i in ids_acudiente}
    if not ids_acudiente:
        return resultado
    consulta = (
        select(
            AcudientePersona.id_acudiente,
            AcudientePersona.vinculo,
            Usuario,
            Persona.fecha_nacimiento,
            _estado_vigente().label("estado"),
        )
        .join(Persona, Persona.numero_identificacion == AcudientePersona.numero_identificacion_persona)
        .join(Usuario, Usuario.numero_identificacion == Persona.numero_identificacion)
        .where(AcudientePersona.id_acudiente.in_(ids_acudiente))
        .order_by(Persona.fecha_nacimiento)
    )
    for id_acudiente, vinculo, u, nacimiento, estado in db.execute(consulta):
        resultado[id_acudiente].append(
            {
                "numero_identificacion": u.numero_identificacion,
                "tipo_identificacion": u.tipo_identificacion,
                "nombres": u.nombres,
                "apellidos": u.apellidos,
                "vinculo": vinculo,
                "fecha_nacimiento": nacimiento,
                "estado": estado,
            }
        )
    return resultado


def listar(db: Session, documento_persona: str) -> list[dict]:
    stmt = (
        select(AcudientePersona.vinculo, Usuario, Acudiente)
        .join(Usuario, Usuario.numero_identificacion == AcudientePersona.id_acudiente)
        .join(
            Acudiente,
            Acudiente.numero_identificacion == AcudientePersona.id_acudiente,
        )
        .where(AcudientePersona.numero_identificacion_persona == documento_persona)
        .order_by(Usuario.apellidos, Usuario.nombres)
    )
    return [
        {
            "numero_identificacion": u.numero_identificacion,
            "tipo_identificacion": u.tipo_identificacion,
            "nombres": u.nombres,
            "apellidos": u.apellidos,
            "vinculo": vinculo,
            "telefono": a.telefono,
            "correo": a.correo,
            "ocupacion": a.ocupacion,
        }
        for vinculo, u, a in db.execute(stmt)
    ]


def existe_vinculo(db: Session, id_acudiente: str, documento_persona: str) -> bool:
    return db.get(AcudientePersona, (id_acudiente, documento_persona)) is not None


def cantidad(db: Session, documento_persona: str) -> int:
    return len(
        list(
            db.scalars(
                select(AcudientePersona.id_acudiente).where(
                    AcudientePersona.numero_identificacion_persona == documento_persona
                )
            )
        )
    )


def eliminar(db: Session, id_acudiente: str, documento_persona: str) -> None:
    db.execute(
        delete(AcudientePersona).where(
            AcudientePersona.id_acudiente == id_acudiente,
            AcudientePersona.numero_identificacion_persona == documento_persona,
        )
    )
    db.flush()


def obtener(db: Session, documento: str):
    """(Acudiente, Usuario) o None."""
    return db.execute(
        select(Acudiente, Usuario)
        .join(Usuario, Usuario.numero_identificacion == Acudiente.numero_identificacion)
        .where(Acudiente.numero_identificacion == documento)
    ).first()


def obtener_vinculo(db: Session, id_acudiente: str, documento_persona: str):
    return db.get(AcudientePersona, (id_acudiente, documento_persona))
