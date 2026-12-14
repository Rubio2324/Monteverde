from datetime import date

from pydantic import BaseModel, Field, model_validator

from app.models.enums import EstadoProceso
from app.schemas.beneficiario import CORREO, TIPOS
from app.schemas.validadores import DOCUMENTO_GENERAL, Documento, Telefono, validar_documento_de


class AcudienteCreate(BaseModel):
    numero_identificacion: Documento
    tipo_identificacion: str = Field(pattern=TIPOS)
    nombres: str = Field(min_length=1, max_length=120)
    apellidos: str = Field(min_length=1, max_length=120)
    vinculo: str = Field(min_length=1, max_length=50)
    telefono: Telefono = None
    correo: str | None = Field(default=None, max_length=150, pattern=CORREO)
    ocupacion: str | None = Field(default=None, max_length=120)
    estado_civil: str | None = Field(default=None, max_length=30)
    direccion: str | None = Field(default=None, max_length=200)
    id_barrio: int | None = None
    nivel_escolar: str | None = Field(default=None, max_length=50)

    @model_validator(mode="after")
    def documento_valido(self):
        return validar_documento_de(self)


class AcudienteOut(BaseModel):
    numero_identificacion: str
    tipo_identificacion: str
    nombres: str
    apellidos: str
    vinculo: str
    telefono: str | None
    correo: str | None
    ocupacion: str | None


class HijoResumen(BaseModel):
    numero_identificacion: str
    tipo_identificacion: str
    nombres: str
    apellidos: str
    vinculo: str
    fecha_nacimiento: date | None
    estado: EstadoProceso | None


class AcudienteResumen(BaseModel):
    numero_identificacion: str
    tipo_identificacion: str
    nombres: str
    apellidos: str
    telefono: str | None
    correo: str | None
    ocupacion: str | None
    hijos: list[HijoResumen]


class PaginaAcudientes(BaseModel):
    total: int
    page: int
    size: int
    items: list[AcudienteResumen]


class AcudienteUpdate(BaseModel):
    """Datos editables del acudiente; el numero de documento no cambia (es la llave)."""
    tipo_identificacion: str | None = Field(default=None, pattern=TIPOS)
    nombres: str | None = Field(default=None, min_length=1, max_length=120)
    apellidos: str | None = Field(default=None, min_length=1, max_length=120)
    telefono: Telefono = None
    correo: str | None = Field(default=None, max_length=150, pattern=CORREO)
    ocupacion: str | None = Field(default=None, max_length=120)


class VinculoUpdate(BaseModel):
    vinculo: str = Field(min_length=1, max_length=50)


class CorreccionDocumento(BaseModel):
    # La regla segun el tipo se revisa en el servicio (el tipo puede no cambiar)
    numero_identificacion: Documento = Field(pattern=DOCUMENTO_GENERAL)
    tipo_identificacion: str | None = Field(default=None, pattern=TIPOS)


class DocumentoCorregido(BaseModel):
    numero_identificacion: str
