from datetime import datetime

from pydantic import BaseModel, ConfigDict


class InscripcionItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    id_respuesta: str
    fecha_respuesta: datetime | None
    estado_procesamiento: str
    error: str | None
    numero_identificacion: str | None
    fecha_importacion: datetime


class BeneficiarioDeInscripcion(BaseModel):
    numero_identificacion: str
    nombres: str
    apellidos: str
    estado: str | None


class InscripcionDetalle(InscripcionItem):
    datos: dict
    # Beneficiario que ya existe con el documento de la respuesta (si hay uno)
    beneficiario: BeneficiarioDeInscripcion | None = None
    # Si el documento no existe: alguien con el mismo nombre y fecha de nacimiento
    posible_duplicado: BeneficiarioDeInscripcion | None = None


class PaginaInscripciones(BaseModel):
    total: int
    page: int
    size: int
    items: list[InscripcionItem]


class ResultadoImportacion(BaseModel):
    leidas: int
    nuevas: int
    procesadas: int
    revision: int
    error: int
    omitidas: int
    # Aspirantes nuevos con un documento que ya tiene un beneficiario: quedan como "duplicada"
    duplicadas: int = 0
