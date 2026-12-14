from datetime import date

from sqlalchemy import and_, exists, func, or_, select
from sqlalchemy.orm import Session

from app.models import (
    AcudientePersona,
    CursoPersona,
    Curso,
    EstadoPersonaHistorial,
    Persona,
    Programa,
    ProgramaPersona,
    Rol,
    Usuario,
    UsuarioRol,
)
from app.models.enums import EstadoProceso


def _estado_vigente():
    """Estado actual = ultimo registro del historial."""
    return (
        select(EstadoPersonaHistorial.estado)
        .where(
            EstadoPersonaHistorial.numero_identificacion
            == Persona.numero_identificacion
        )
        .order_by(
            EstadoPersonaHistorial.fecha_estado.desc(),
            EstadoPersonaHistorial.id_estado.desc(),
        )
        .limit(1)
        .correlate(Persona)
        .scalar_subquery()
    )


def _filtros(q, estado, id_programa):
    filtros = []
    if q:
        patron = f"%{q}%"
        filtros.append(
            or_(
                Usuario.numero_identificacion.ilike(patron),
                Usuario.nombres.ilike(patron),
                Usuario.apellidos.ilike(patron),
            )
        )
    if id_programa:
        filtros.append(
            exists().where(
                ProgramaPersona.id_programa == id_programa,
                ProgramaPersona.numero_identificacion_persona
                == Persona.numero_identificacion,
            )
        )
    if estado:
        filtros.append(_estado_vigente() == estado)
    return filtros


def _hace(hoy: date, anios: int) -> date:
    try:
        return hoy.replace(year=hoy.year - anios)
    except ValueError:  # 29 de febrero
        return hoy.replace(year=hoy.year - anios, day=28)


def condiciones_alerta(hoy: date):
    """Condiciones que dejan a un beneficiario "En revision" (ver coherencia.alertas)."""
    nacimiento = Persona.fecha_nacimiento
    h7, h18 = _hace(hoy, 7), _hace(hoy, 18)  # nacido despues de h7 => menor de 7 anios
    sin = lambda modelo, columna: ~exists().where(columna == Persona.numero_identificacion)
    return [
        Persona.autoriza_tratamiento_datos.is_(False),
        and_(
            nacimiento.isnot(None),
            or_(
                and_(Usuario.tipo_identificacion == "TI", or_(nacimiento > h7, nacimiento <= h18)),
                and_(Usuario.tipo_identificacion == "RC", nacimiento <= h7),
                and_(Usuario.tipo_identificacion == "CC", nacimiento > h18),
            ),
        ),
        and_(Persona.primera_comunion.is_(True), Persona.bautizado.is_(False)),
        sin(ProgramaPersona, ProgramaPersona.numero_identificacion_persona),
        and_(
            _estado_vigente() == EstadoProceso.matriculado,
            sin(CursoPersona, CursoPersona.numero_identificacion_persona),
        ),
        and_(
            nacimiento > h18,
            _estado_vigente().in_(
                [EstadoProceso.aspirante, EstadoProceso.admitido, EstadoProceso.matriculado]
            ),
            sin(AcudientePersona, AcudientePersona.numero_identificacion_persona),
        ),
    ]


def contar_en_revision(db: Session, hoy: date) -> int:
    return db.scalar(
        select(func.count())
        .select_from(Persona)
        .join(Usuario, Persona.numero_identificacion == Usuario.numero_identificacion)
        .where(or_(*condiciones_alerta(hoy)))
    ) or 0


def listar(db: Session, q, estado, id_programa, page: int, size: int, revision: bool = False):
    filtros = _filtros(q, estado, id_programa)
    if revision:
        filtros.append(or_(*condiciones_alerta(date.today())))
    union = Persona.numero_identificacion == Usuario.numero_identificacion
    total = db.scalar(
        select(func.count()).select_from(Persona).join(Usuario, union).where(*filtros)
    )
    consulta = (
        select(Persona, Usuario, _estado_vigente().label("estado"))
        .join(Usuario, union)
        .where(*filtros)
        .order_by(Usuario.apellidos, Usuario.nombres)
        .offset((page - 1) * size)
        .limit(size)
    )
    return total or 0, db.execute(consulta).all()


def conteos(db: Session, documentos: list[str]) -> dict[str, tuple[int, int]]:
    """Por beneficiario: (acudientes vinculados, cursos matriculados)."""
    if not documentos:
        return {}
    acudientes = dict(
        db.execute(
            select(AcudientePersona.numero_identificacion_persona, func.count())
            .where(AcudientePersona.numero_identificacion_persona.in_(documentos))
            .group_by(AcudientePersona.numero_identificacion_persona)
        ).all()
    )
    cursos = dict(
        db.execute(
            select(CursoPersona.numero_identificacion_persona, func.count())
            .where(CursoPersona.numero_identificacion_persona.in_(documentos))
            .group_by(CursoPersona.numero_identificacion_persona)
        ).all()
    )
    return {d: (acudientes.get(d, 0), cursos.get(d, 0)) for d in documentos}


def programas_de(db: Session, documentos: list[str]) -> dict[str, list[tuple[int, str]]]:
    """Programas (id, nombre) de cada beneficiario."""
    resultado: dict[str, list[tuple[int, str]]] = {d: [] for d in documentos}
    if not documentos:
        return resultado
    filas = db.execute(
        select(ProgramaPersona.numero_identificacion_persona, Programa.id_programa, Programa.nombre)
        .join(Programa, Programa.id_programa == ProgramaPersona.id_programa)
        .where(ProgramaPersona.numero_identificacion_persona.in_(documentos))
        .order_by(Programa.nombre)
    ).all()
    for documento, id_programa, nombre in filas:
        if (id_programa, nombre) not in resultado[documento]:
            resultado[documento].append((id_programa, nombre))
    return resultado


def programas_existentes(db: Session, ids: set[int]) -> set[int]:
    return set(db.scalars(select(Programa.id_programa).where(Programa.id_programa.in_(ids))))


def agregar_programa(db: Session, documento: str, id_programa: int) -> None:
    db.add(ProgramaPersona(id_programa=id_programa, numero_identificacion_persona=documento))
    db.flush()


def quitar_programa(db: Session, documento: str, id_programa: int) -> None:
    for fila in db.scalars(
        select(ProgramaPersona).where(
            ProgramaPersona.numero_identificacion_persona == documento,
            ProgramaPersona.id_programa == id_programa,
        )
    ):
        db.delete(fila)
    db.flush()


def tiene_cursos_en_programa(db: Session, documento: str, id_programa: int) -> bool:
    return bool(
        db.scalar(
            select(
                exists().where(
                    CursoPersona.numero_identificacion_persona == documento,
                    CursoPersona.id_curso == Curso.id_curso,
                    Curso.id_programa == id_programa,
                )
            )
        )
    )


def obtener(db: Session, documento: str):
    consulta = (
        select(Persona, Usuario, _estado_vigente().label("estado"))
        .join(Usuario, Persona.numero_identificacion == Usuario.numero_identificacion)
        .where(Persona.numero_identificacion == documento)
    )
    return db.execute(consulta).first()


def obtener_persona(db: Session, documento: str) -> Persona | None:
    return db.get(Persona, documento)


def obtener_usuario(db: Session, documento: str) -> Usuario | None:
    return db.get(Usuario, documento)


def estado_vigente_de(db: Session, documento: str):
    return db.scalar(
        select(EstadoPersonaHistorial.estado)
        .where(EstadoPersonaHistorial.numero_identificacion == documento)
        .order_by(
            EstadoPersonaHistorial.fecha_estado.desc(),
            EstadoPersonaHistorial.id_estado.desc(),
        )
        .limit(1)
    )


def historial(db: Session, documento: str):
    return list(
        db.scalars(
            select(EstadoPersonaHistorial)
            .where(EstadoPersonaHistorial.numero_identificacion == documento)
            .order_by(
                EstadoPersonaHistorial.fecha_estado.desc(),
                EstadoPersonaHistorial.id_estado.desc(),
            )
        )
    )


def agregar_estado(
    db: Session, documento: str, estado: EstadoProceso, observaciones: str | None
) -> None:
    db.add(
        EstadoPersonaHistorial(
            numero_identificacion=documento,
            estado=estado,
            activo=True,
            fecha_estado=date.today(),
            observaciones=observaciones,
        )
    )
    db.flush()


def tiene_matriculas(db: Session, documento: str) -> bool:
    return bool(
        db.scalar(
            select(exists().where(CursoPersona.numero_identificacion_persona == documento))
        )
    )


def tiene_acudiente(db: Session, documento: str) -> bool:
    return bool(
        db.scalar(
            select(
                exists().where(
                    AcudientePersona.numero_identificacion_persona == documento
                )
            )
        )
    )


def crear(db: Session, datos_usuario: dict, datos_persona: dict) -> None:
    documento = datos_usuario["numero_identificacion"]
    db.add(Usuario(**datos_usuario, password_hash=None, estado="inactivo"))
    db.flush()
    db.add(Persona(numero_identificacion=documento, **datos_persona))
    db.flush()
    agregar_estado(db, documento, EstadoProceso.aspirante, "Registro inicial")
    rol = db.scalar(select(Rol).filter_by(nombre="Estudiante"))
    if rol is not None:
        db.add(UsuarioRol(numero_identificacion=documento, id_rol=rol.id_rol))
    db.flush()


def nacidos_el(db: Session, nacimiento: date) -> list[Usuario]:
    """Usuarios cuya ficha tiene esa fecha de nacimiento (para detectar posibles duplicados)."""
    return list(
        db.scalars(
            select(Usuario)
            .join(Persona, Persona.numero_identificacion == Usuario.numero_identificacion)
            .where(Persona.fecha_nacimiento == nacimiento)
        )
    )
