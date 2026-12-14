from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy.orm import Session

from app.core.deps import get_db, requiere_roles
from app.models import Usuario
from app.schemas.vinculo import PaginaAcudientes
from app.services import vinculo_service as servicio

router = APIRouter(prefix="/acudientes", tags=["Acudientes"])


@router.get("", response_model=PaginaAcudientes)
def listar(
    request: Request,
    q: str | None = Query(default=None, max_length=100),
    page: int = Query(default=1, ge=1),
    size: int = Query(default=24, ge=1, le=100),
    admin: Usuario = Depends(requiere_roles("Administrador")),
    db: Session = Depends(get_db),
):
    """Acudientes con sus beneficiarios a cargo. Busca por documento o nombre del acudiente o de un hijo."""
    ip = request.client.host if request.client else None
    return servicio.listar_acudientes(db, admin, q, page, size, ip)
