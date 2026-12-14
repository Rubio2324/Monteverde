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


# ------------------------------------------------------------ documentos de identidad
# Longitudes segun la Registraduria (NUIP de 10 digitos desde 2003; los NIP anteriores
# de 11 siguen como tarjeta de identidad), Minsalud/SISPRO (CC hasta 10, CE hasta 6,
# PA hasta 16 alfanumerico) y la Res. 572 de 2022 (PPT hasta 8). Los minimos admiten
# cedulas antiguas cortas; la CE admite 7 por los formatos recientes.
REGLAS_DOCUMENTO = {
    "RC": (r"\d{10,11}", "El registro civil (NUIP) tiene 10 u 11 dígitos"),
    "TI": (r"\d{10,11}", "La tarjeta de identidad tiene 10 u 11 dígitos"),
    "CC": (r"\d{3,10}", "La cédula de ciudadanía tiene entre 3 y 10 dígitos"),
    "CE": (r"\d{3,7}", "La cédula de extranjería tiene entre 3 y 7 dígitos"),
    "PPT": (r"\d{3,8}", "El permiso por protección temporal tiene entre 3 y 8 dígitos"),
    "PA": (r"[A-Z0-9]{5,16}", "El pasaporte tiene entre 5 y 16 letras o números"),
    "OTRO": (r"[A-Z0-9]{3,16}", "El documento tiene entre 3 y 16 letras o números"),
}
# Cualquier documento valido de cualquier tipo (para buscar o referenciar)
DOCUMENTO_GENERAL = r"^[0-9A-Z]{3,16}$"


def limpiar_documento(valor) -> str:
    """Quita espacios, puntos y guiones y pasa a mayusculas (no quita letras)."""
    return re.sub(r"[\s.\-]", "", str(valor or "")).upper()


def error_documento(tipo: str | None, numero: str | None) -> str | None:
    """Mensaje si el numero no cumple la regla de su tipo de documento; None si es valido."""
    numero = limpiar_documento(numero)
    if not numero:
        return "Falta el número de documento"
    patron, regla = REGLAS_DOCUMENTO.get(tipo or "OTRO", REGLAS_DOCUMENTO["OTRO"])
    if not re.fullmatch(patron, numero):
        return f"{regla} (se escribió {numero}, {len(numero)} caracteres)"
    return None


# Tipo para los campos de numero de documento: limpia; la regla por tipo se revisa
# en cada esquema con validar_documento_de
Documento = Annotated[str, BeforeValidator(limpiar_documento)]


def validar_documento_de(modelo, campo_tipo="tipo_identificacion", campo_numero="numero_identificacion"):
    """Para usar en un model_validator(mode="after"): revisa el numero segun el tipo."""
    tipo, numero = getattr(modelo, campo_tipo, None), getattr(modelo, campo_numero, None)
    if numero is not None:
        mensaje = error_documento(tipo, numero)
        if mensaje:
            raise ValueError(mensaje)
    return modelo
