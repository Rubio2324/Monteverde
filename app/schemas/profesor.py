from datetime import date, time

from pydantic import BaseModel, Field, model_validator

from app.models.enums import EstadoProceso
from app.schemas.beneficiario import CORREO
from app.schemas.validadores import Documento, validar_documento_de

TIPOS_PROFESOR = r"^(CC|CE|PPT|PA|OTRO)$"
ESTADOS = r"^(activo|inactivo)$"


class ProfesorIn(BaseModel):
    tipo_identificacion: str = Field(pattern=TIPOS_PROFESOR)
    nombres: str = Field(min_length=1, max_length=120)
    apellidos: str = Field(min_length=1, max_length=120)
    correo: str | None = Field(default=None, max_length=150, pattern=CORREO)
    id_profesion: int | None = None
    # Para crear una profesion nueva desde el mismo formulario
    nueva_profesion: str | None = Field(default=None, max_length=120)
    universidad_graduacion: str | None = Field(default=None, max_length=150)
    grado_profesion: str | None = Field(default=None, max_length=100)
    es_preceptor: bool = False
    estado: str = Field(default="activo", pattern=ESTADOS)


class ProfesorCreate(ProfesorIn):
    numero_identificacion: Documento

    @model_validator(mode="after")
    def documento_valido(self):
        return validar_documento_de(self)


class CursoDeProfesor(BaseModel):
    id_curso: int
    nombre: str
    programa: str
    dia: str | None
    hora_inicio: time | None
    hora_fin: time | None
    fecha_inicio: date | None
    fecha_fin: date | None
    matriculados: int
    vigente: bool


class Preceptuado(BaseModel):
    numero_identificacion: str
    nombres: str
    apellidos: str
    estado: EstadoProceso | None
    fecha_inicio: date
    fecha_fin: date | None


class ProfesorDetalle(BaseModel):
    numero_identificacion: str
    tipo_identificacion: str
    nombres: str
    apellidos: str
    correo: str | None
    id_profesion: int | None
    profesion: str | None
    universidad_graduacion: str | None
    grado_profesion: str | None
    es_preceptor: bool
    estado: str
    programas: list[str]
    cursos: list[CursoDeProfesor]
    preceptuados: list[Preceptuado]
