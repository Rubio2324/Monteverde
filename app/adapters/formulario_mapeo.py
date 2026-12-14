"""Mapeo entre las preguntas del formulario y los campos del sistema.

Cada pregunta se identifica por el INICIO de su titulo, sin tildes ni signos
y sin la numeracion. Las columnas que no aparecen aqui se ignoran.
Los titulos deben coincidir con docs/formulario_inscripcion.md y con
integraciones/google_forms/crear_formulario.gs.
"""
import hashlib
import json
import re
from datetime import date, datetime, timedelta, timezone

from app.core.textos import normalizar, solo_digitos
from app.models.enums import Localidad

ZONA = timezone(timedelta(hours=-5))

TITULOS = [
    ("marca_temporal", "Marca temporal"),
    ("marca_temporal", "Timestamp"),
    ("autorizacion", "Autorización de tratamiento de datos personales"),
    ("tipo_registro", "Dentro de Monte Verde, ¿actualmente usted es?"),
    ("programa", "Programa al que se inscribe"),
    ("nombres", "Nombres del aspirante"),
    ("apellidos", "Apellidos del aspirante"),
    ("tipo_documento", "Tipo de documento del aspirante"),
    ("documento", "Número de documento del aspirante"),
    ("fecha_nacimiento", "Fecha de nacimiento del aspirante"),
    ("es_menor", "¿El aspirante es menor de edad?"),
    ("telefono", "Teléfono de contacto del aspirante"),
    ("correo", "Correo electrónico del aspirante"),
    ("direccion", "Dirección de residencia"),
    ("localidad", "Localidad donde vive"),
    ("barrio", "Barrio donde vive"),
    ("estrato", "Estrato socioeconómico"),
    ("eps", "EPS del aspirante"),
    ("grado", "Grado que cursa actualmente"),
    ("colegio", "Colegio del que proviene"),
    ("religion", "¿Qué religión profesa?"),
    ("sacramentos", "Si es católico, ¿qué sacramentos ha recibido?"),
    ("preceptor", "Nombre de su preceptor"),
    ("foto", "Foto tipo documento"),
    ("boletin", "Último boletín entregado por el colegio"),
]

# Acudientes: mismas preguntas para el principal y el segundo
ACUDIENTES = [
    ("acudiente1", "del acudiente principal"),
    ("acudiente2", "del segundo acudiente"),
]
_CAMPOS_ACUDIENTE = [
    ("parentesco", "Parentesco"),
    ("nombres", "Nombres"),
    ("apellidos", "Apellidos"),
    ("tipo_documento", "Tipo de documento"),
    ("documento", "Número de documento"),
    ("telefono", "Teléfono"),
    ("correo", "Correo electrónico"),
    ("ocupacion", "Ocupación"),
    ("estado_civil", "Estado civil"),
    ("nivel_escolar", "Nivel escolar"),
]
TITULOS += [
    (f"{clave}_{campo}", f"{titulo} {sufijo}")
    for clave, sufijo in ACUDIENTES
    for campo, titulo in _CAMPOS_ACUDIENTE
]

# Se prueba primero el titulo mas largo, para evitar choques entre prefijos
_PREFIJOS = sorted(
    ((clave, normalizar(titulo)) for clave, titulo in TITULOS),
    key=lambda par: len(par[1]),
    reverse=True,
)

_TIPOS_DOCUMENTO = {
    "tarjeta de identidad": "TI", "ti": "TI",
    "cedula de ciudadania": "CC", "cc": "CC",
    "registro civil": "RC", "rc": "RC",
    "cedula de extranjeria": "CE", "ce": "CE",
    "permiso por proteccion temporal ppt": "PPT", "ppt": "PPT",
    "pasaporte": "PA",
}


def texto(valor) -> str | None:
    if valor is None:
        return None
    limpio = str(valor).strip()
    return limpio or None


def mapear_fila(fila: dict) -> dict:
    datos: dict = {}
    for encabezado, valor in fila.items():
        enc = re.sub(r"^\d+\s+", "", normalizar(encabezado))
        for clave, prefijo in _PREFIJOS:
            if enc.startswith(prefijo):
                datos.setdefault(clave, texto(valor))
                break
    return datos


def es_si(valor) -> bool:
    return normalizar(valor).startswith(("si", "acepto", "autorizo"))


def parsear_fecha(valor) -> date | None:
    t = texto(valor)
    if not t:
        return None
    t = t.split()[0]
    for formato in ("%d/%m/%Y", "%Y-%m-%d", "%d-%m-%Y"):
        try:
            return datetime.strptime(t, formato).date()
        except ValueError:
            continue
    return None


def fecha_marca(datos: dict) -> datetime | None:
    t = datos.get("marca_temporal")
    if not t:
        return None
    for formato in ("%d/%m/%Y %H:%M:%S", "%d/%m/%Y %H:%M", "%Y-%m-%d %H:%M:%S"):
        try:
            return datetime.strptime(t, formato).replace(tzinfo=ZONA)
        except ValueError:
            continue
    return None


def identificador(datos: dict, fila: dict) -> str:
    base = f"{datos.get('marca_temporal') or ''}|{solo_digitos(datos.get('documento'))}"
    if base == "|":
        base = json.dumps(fila, sort_keys=True, ensure_ascii=False)
    return hashlib.sha256(base.encode("utf-8")).hexdigest()[:40]


def tipo_documento(valor) -> str:
    return _TIPOS_DOCUMENTO.get(normalizar(valor), "OTRO")


def localidad(valor) -> Localidad | None:
    n = normalizar(valor)
    for loc in Localidad:
        if normalizar(loc.value.replace("_", " ")) == n:
            return loc
    return None


def sacramentos(valor) -> tuple[bool | None, bool | None]:
    n = normalizar(valor)
    if not n:
        return None, None
    if n.startswith("ninguno"):
        return False, False
    return "bautismo" in n, "primera comunion" in n


def correo_valido(valor: str) -> bool:
    return re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", valor) is not None


def estrato(valor) -> int | None:
    t = solo_digitos(valor)
    return int(t) if t and 1 <= int(t) <= 6 else None
