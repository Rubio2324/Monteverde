from fastapi import APIRouter, Depends, Request, Response, status
from sqlalchemy.orm import Session

from app.core.deps import get_db, requiere_roles
from app.models import Usuario
from app.schemas.profesor import ProfesorCreate, ProfesorDetalle, ProfesorIn
from app.services import profesor_service as servicio

# La lista (GET /profesores) esta en academico_controller: la usan los cursos y esta vista
router = APIRouter(prefix="/profesores", tags=["Profesores"])
SoloAdmin = Depends(requiere_roles("Administrador"))


def _ip(request: Request) -> str | None:
    return request.client.host if request.client else None


@router.post("", response_model=ProfesorDetalle, status_code=status.HTTP_201_CREATED)
def crear(
    datos: ProfesorCreate, request: Request,
    admin: Usuario = SoloAdmin, db: Session = Depends(get_db),
):
    return servicio.crear(db, admin, datos, _ip(request))


@router.get("/{documento}", response_model=ProfesorDetalle)
def consultar(
    documento: str, request: Request,
    admin: Usuario = SoloAdmin, db: Session = Depends(get_db),
):
    return servicio.consultar(db, admin, documento, _ip(request))


@router.put("/{documento}", response_model=ProfesorDetalle)
def actualizar(
    documento: str, datos: ProfesorIn, request: Request,
    admin: Usuario = SoloAdmin, db: Session = Depends(get_db),
):
    return servicio.actualizar(db, admin, documento, datos, _ip(request))


@router.delete("/{documento}", status_code=status.HTTP_204_NO_CONTENT)
def eliminar(
    documento: str, request: Request,
    admin: Usuario = SoloAdmin, db: Session = Depends(get_db),
):
    servicio.eliminar(db, admin, documento, _ip(request))
    return Response(status_code=status.HTTP_204_NO_CONTENT)
