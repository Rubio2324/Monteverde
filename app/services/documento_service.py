"""Correccion del numero de documento de una persona.

El documento es la llave primaria de `usuarios` y las demas tablas lo usan como
llave foranea (sin ON UPDATE CASCADE). Por eso no se edita en el sitio: dentro de
una transaccion se crea la fila con el documento correcto, se mueven a ella todas
las referencias y se borra la fila con el documento equivocado. La auditoria
anterior no se reescribe: conserva el documento con el que ocurrio cada accion y
se agrega una entrada CORREGIR_DOCUMENTO con el valor anterior y el nuevo.
"""

from sqlalchemy import delete, insert, literal, select, update
from sqlalchemy.orm import Session

from app.core.errors import Conflicto, NoEncontrado, ReglaNegocio
from app.db.base import Base
from app.models import Acudiente, InscripcionFormulario, Persona, Usuario
from app.services import auditoria_service as bitacora
from app.schemas.validadores import error_documento, limpiar_documento
from app.services import coherencia

LLAVE = "numero_identificacion"


def _hijas(tabla):
    """(tabla, columna) que apuntan a tabla.numero_identificacion."""
    for t in Base.metadata.sorted_tables:
        for fk in t.foreign_keys:
            if fk.column.table is tabla and fk.column.name == LLAVE:
                yield t, fk.parent


def _es_referenciada(tabla) -> bool:
    return LLAVE in tabla.c and any(True for _ in _hijas(tabla))


def _mover(db: Session, tabla, viejo: str, nuevo: str) -> None:
    """Copia la fila con el documento nuevo, mueve sus referencias y borra la vieja."""
    llave = tabla.c[LLAVE]
    if db.execute(select(llave).where(llave == viejo)).first() is None:
        return
    columnas = [c.name for c in tabla.columns]
    origen = select(
        *[literal(nuevo).label(c) if c == LLAVE else tabla.c[c] for c in columnas]
    ).where(llave == viejo)
    db.execute(insert(tabla).from_select(columnas, origen))
    for hija, columna in _hijas(tabla):
        # Si la hija usa el documento como su propia llave y otras tablas la
        # referencian (persona, acudiente, profesor), se mueve igual que esta
        if columna.name == LLAVE and columna.primary_key and _es_referenciada(hija):
            _mover(db, hija, viejo, nuevo)
        else:
            db.execute(update(hija).where(columna == viejo).values({columna.name: nuevo}))
    db.execute(delete(tabla).where(llave == viejo))


def corregir(
    db: Session, admin: Usuario, actual: str, nuevo: str, tipo: str | None, rol: str, ip
) -> str:
    """rol: 'beneficiario' o 'acudiente' (desde donde se pide la correccion)."""
    nuevo = limpiar_documento(nuevo)
    usuario = db.get(Usuario, actual)
    if usuario is None:
        raise NoEncontrado("Persona no encontrada")
    # El numero nuevo debe cumplir la regla del tipo con el que queda (el nuevo o el actual)
    mensaje = error_documento(tipo or usuario.tipo_identificacion, nuevo)
    if mensaje:
        raise ReglaNegocio(mensaje)
    modelo = Persona if rol == "beneficiario" else Acudiente
    if db.get(modelo, actual) is None:
        raise NoEncontrado(f"No hay un {rol} con el documento {actual}")
    if actual == admin.numero_identificacion:
        raise ReglaNegocio("No puedes corregir el documento de tu propia cuenta")
    if nuevo == actual and (tipo is None or tipo == usuario.tipo_identificacion):
        raise ReglaNegocio("El documento nuevo es igual al actual")
    if nuevo != actual and db.get(Usuario, nuevo) is not None:
        raise Conflicto(f"Ya existe una persona con el documento {nuevo}")

    tipo_anterior = usuario.tipo_identificacion
    if tipo and rol == "beneficiario":
        motivos = coherencia.incoherencias(tipo, db.get(Persona, actual).fecha_nacimiento)
        if motivos:
            raise ReglaNegocio(". ".join(motivos))
    if tipo:
        usuario.tipo_identificacion = tipo
    db.flush()
    if nuevo != actual:
        _mover(db, Usuario.__table__, actual, nuevo)
        # Las respuestas del formulario guardan el documento como texto (no es llave)
        db.execute(
            update(InscripcionFormulario)
            .where(InscripcionFormulario.numero_identificacion == actual)
            .values(numero_identificacion=nuevo)
        )
    db.expire_all()
    detalle = f"{rol}: {tipo_anterior} {actual} -> {tipo or tipo_anterior} {nuevo}"
    bitacora.registrar(
        db, "CORREGIR_DOCUMENTO", "ok", admin.numero_identificacion,
        recurso=nuevo, ip=ip, detalle=detalle,
    )
    db.commit()
    return nuevo
