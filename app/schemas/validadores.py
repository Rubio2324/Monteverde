"""Validaciones compartidas por los esquemas y la importacion del formulario."""
import re
from typing import Annotated

from pydantic import BeforeValidator

TELEFONO = re.compile(r"^\+?\d{7,15}$")
MENSAJE_TELEFONO = "El teléfono solo puede tener números (entre 7 y 15 dígitos, opcionalmente con + al inicio)"


def limpiar_telefono(valor) -> str | None:
    """Quita espacios, guiones, puntos y parentesis. None si queda vacio.

    Lanza ValueError si contiene letras u otros simbolos o no tiene entre 7 y 15 digitos.
    """
    if valor is None:
        return None
    texto = re.sub(r"[\s\-().]", "", str(valor))
    if not texto:
        return None
    if not TELEFONO.match(texto):
        raise ValueError(MENSAJE_TELEFONO)
    return texto


# Tipo para los campos de telefono de los esquemas de entrada
Telefono = Annotated[str | None, BeforeValidator(limpiar_telefono)]
