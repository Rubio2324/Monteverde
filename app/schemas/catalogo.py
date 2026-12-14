from pydantic import BaseModel


class ItemCatalogo(BaseModel):
    id: int
    nombre: str


class BarrioItem(ItemCatalogo):
    localidad: str | None


class LocalidadItem(BaseModel):
    id: str  # valor del enum (p. ej. Ciudad_Bolivar)
    nombre: str  # nombre para mostrar (p. ej. Ciudad Bolívar)


class CatalogosOut(BaseModel):
    barrios: list[BarrioItem]
    localidades: list[LocalidadItem]
    eps: list[ItemCatalogo]
    religiones: list[ItemCatalogo]
    instituciones: list[ItemCatalogo]
    programas: list[ItemCatalogo]
    asociaciones: list[ItemCatalogo] = []
    profesiones: list[ItemCatalogo] = []