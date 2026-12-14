from pydantic import BaseModel, Field

from app.models.enums import EstadoProceso, Localidad
from app.schemas.beneficiario import CORREO
from app.schemas.validadores import Telefono


class ContactoIn(BaseModel):
    nombre: str = Field(min_length=1, max_length=150)
    cargo: str | None = Field(default=None, max_length=100)
    telefono: Telefono = None
    correo: str | None = Field(default=None, max_length=150, pattern=CORREO)


class ContactoOut(BaseModel):
    id_contacto: int
    nombre: str
    cargo: str | None
    telefono: str | None
    correo: str | None


class ColegioIn(BaseModel):
    nombre: str = Field(min_length=1, max_length=150)
    direccion: str | None = Field(default=None, max_length=200)
    # Igual que en el beneficiario: localidad + nombre del barrio (se crea si no existe)
    localidad: Localidad | None = None
    barrio: str | None = Field(default=None, max_length=120)
    id_asociacion: int | None = None
    # Para crear una asociacion nueva desde el mismo formulario
    nueva_asociacion: str | None = Field(default=None, max_length=150)


class ColegioCreate(ColegioIn):
    # Nombre con el que llego en el formulario: sus beneficiarios quedan asignados al nuevo colegio
    asignar_pendiente: str | None = Field(default=None, max_length=300)


class ColegioResumen(BaseModel):
    id_institucion: int
    nombre: str
    direccion: str | None
    id_barrio: int | None
    barrio: str | None
    localidad: str | None
    localidad_nombre: str | None
    id_asociacion: int | None
    asociacion: str | None
    contactos: int
    beneficiarios: int


class BeneficiarioDeColegio(BaseModel):
    numero_identificacion: str
    tipo_identificacion: str
    nombres: str
    apellidos: str
    grado: str | None
    estado: EstadoProceso | None


class ColegioDetalle(ColegioResumen):
    lista_contactos: list[ContactoOut]
    lista_beneficiarios: list[BeneficiarioDeColegio]


class PaginaColegios(BaseModel):
    total: int
    page: int
    size: int
    items: list[ColegioResumen]


class ColegioPendiente(BaseModel):
    nombre: str  # como lo escribieron en el formulario
    respuestas: int
    beneficiarios: int  # beneficiarios sin colegio asignado que lo mencionaron


class AsignarPendiente(BaseModel):
    nombre: str = Field(min_length=1, max_length=300)
    id_institucion: int


class Asignados(BaseModel):
    asignados: int
