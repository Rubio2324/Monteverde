from fastapi import APIRouter, Depends, Query, Request, Response, status
from sqlalchemy.orm import Session

from app.core.deps import get_db, requiere_roles
from app.models import Usuario
from app.models.enums import Localidad
from app.schemas.colegio import (
    AsignarPendiente,
    Asignados,
    ColegioCreate,
    ColegioDetalle,
    ColegioIn,
    ColegioPendiente,
    ContactoIn,
    ContactoOut,
    PaginaColegios,
)
from app.services import colegio_service as servicio

router = APIRouter(prefix="/colegios", tags=["Colegios"])
SoloAdmin = Depends(requiere_roles("Administrador"))


def _ip(request: Request) -> str | None:
    return request.client.host if request.client else None


@router.get("", response_model=PaginaColegios)
def listar(
    request: Request,
    q: str | None = Query(default=None, max_length=100),
    localidad: Localidad | None = None,
    id_asociacion: int | None = None,
    page: int = Query(default=1, ge=1),
    size: int = Query(default=20, ge=1, le=100),
    admin: Usuario = SoloAdmin,
    db: Session = Depends(get_db),
):
    return servicio.listar(db, admin, q, localidad, id_asociacion, page, size, _ip(request))


@router.get("/pendientes", response_model=list[ColegioPendiente])
def pendientes(admin: Usuario = SoloAdmin, db: Session = Depends(get_db)):
    """Colegios que llegaron en el formulario y no estan en el catalogo."""
    return servicio.pendientes(db)


@router.post("/pendientes/asignar", response_model=Asignados)
def asignar_pendiente(
    datos: AsignarPendiente, request: Request,
    admin: Usuario = SoloAdmin, db: Session = Depends(get_db),
):
    return servicio.asignar_pendiente(db, admin, datos.nombre, datos.id_institucion, _ip(request))


@router.get("/formulario", response_model=list[str])
def nombres_para_formulario(admin: Usuario = SoloAdmin, db: Session = Depends(get_db)):
    """Lista de nombres para pegar como opciones en la pregunta del formulario."""
    return servicio.nombres_para_formulario(db)


@router.post("", response_model=ColegioDetalle, status_code=status.HTTP_201_CREATED)
def crear(
    datos: ColegioCreate, request: Request,
    admin: Usuario = SoloAdmin, db: Session = Depends(get_db),
):
    return servicio.crear(db, admin, datos, _ip(request))


@router.get("/{id_institucion}", response_model=ColegioDetalle)
def consultar(
    id_institucion: int, request: Request,
    admin: Usuario = SoloAdmin, db: Session = Depends(get_db),
):
    return servicio.consultar(db, admin, id_institucion, _ip(request))


@router.put("/{id_institucion}", response_model=ColegioDetalle)
def actualizar(
    id_institucion: int, datos: ColegioIn, request: Request,
    admin: Usuario = SoloAdmin, db: Session = Depends(get_db),
):
    return servicio.actualizar(db, admin, id_institucion, datos, _ip(request))


@router.delete("/{id_institucion}", status_code=status.HTTP_204_NO_CONTENT)
def eliminar(
    id_institucion: int, request: Request,
    admin: Usuario = SoloAdmin, db: Session = Depends(get_db),
):
    servicio.eliminar(db, admin, id_institucion, _ip(request))
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/{id_institucion}/contactos", response_model=ContactoOut, status_code=status.HTTP_201_CREATED
)
def crear_contacto(
    id_institucion: int, datos: ContactoIn, request: Request,
    admin: Usuario = SoloAdmin, db: Session = Depends(get_db),
):
    return servicio.crear_contacto(db, admin, id_institucion, datos, _ip(request))


@router.put("/{id_institucion}/contactos/{id_contacto}", response_model=ContactoOut)
def actualizar_contacto(
    id_institucion: int, id_contacto: int, datos: ContactoIn, request: Request,
    admin: Usuario = SoloAdmin, db: Session = Depends(get_db),
):
    return servicio.actualizar_contacto(db, admin, id_institucion, id_contacto, datos, _ip(request))


@router.delete("/{id_institucion}/contactos/{id_contacto}", status_code=status.HTTP_204_NO_CONTENT)
def eliminar_contacto(
    id_institucion: int, id_contacto: int, request: Request,
    admin: Usuario = SoloAdmin, db: Session = Depends(get_db),
):
    servicio.eliminar_contacto(db, admin, id_institucion, id_contacto, _ip(request))
    return Response(status_code=status.HTTP_204_NO_CONTENT)
