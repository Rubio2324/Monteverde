"""Reglas de coherencia logica entre datos de un beneficiario.

Las usan el importador (marca la respuesta para revision) y el registro/edicion
manual (no deja guardar hasta que se corrija).
"""
from datetime import date

# Documento de identidad colombiano segun la edad: tipo -> (edad minima, edad maxima, regla)
EDADES_DOCUMENTO = {
    "RC": (0, 6, "El registro civil se usa hasta los 6 años"),
    "TI": (7, 17, "La tarjeta de identidad corresponde a personas de 7 a 17 años"),
    "CC": (18, 200, "La cédula de ciudadanía es para mayores de edad"),
}


def edad(nacimiento: date, hoy: date | None = None) -> int:
    hoy = hoy or date.today()
    return hoy.year - nacimiento.year - ((hoy.month, hoy.day) < (nacimiento.month, nacimiento.day))


def incoherencias(
    tipo: str | None,
    nacimiento: date | None,
    bautizado: bool | None = None,
    primera_comunion: bool | None = None,
) -> list[str]:
    """Lista de datos que no cuadran entre si (vacia si todo es coherente)."""
    motivos = []
    if tipo in EDADES_DOCUMENTO and nacimiento is not None:
        minimo, maximo, regla = EDADES_DOCUMENTO[tipo]
        anios = edad(nacimiento)
        if not minimo <= anios <= maximo:
            motivos.append(f"{regla}, pero según la fecha de nacimiento tiene {anios} años")
    if primera_comunion and bautizado is False:
        motivos.append("Figura con primera comunión pero no bautizado; la comunión requiere el bautizo")
    return motivos


# Alertas de un beneficiario: si tiene alguna queda "En revision".
# Las mismas condiciones en SQL estan en persona_repository.condiciones_alerta.
ESTADOS_ACTIVOS = {"aspirante", "admitido", "matriculado"}


def alertas(
    *, tipo, nacimiento, bautizado, primera_comunion, autoriza, estado,
    acudientes: int, cursos: int, programas: int,
) -> list[str]:
    estado = getattr(estado, "value", estado)
    lista = []
    if not autoriza:
        lista.append("Sin autorización de datos")
    if incoherencias(tipo, nacimiento, bautizado, primera_comunion):
        lista.append("Datos que no cuadran")
    if not programas:
        lista.append("Sin programa")
    if estado == "matriculado" and not cursos:
        lista.append("Matriculado sin cursos")
    if (
        nacimiento is not None and edad(nacimiento) < 18
        and estado in ESTADOS_ACTIVOS and not acudientes
    ):
        lista.append("Menor sin acudiente")
    return lista
