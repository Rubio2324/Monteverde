from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.deps import get_db, requiere_roles
from app.models import Usuario
from app.schemas.resumen import Resumen
from app.services import resumen_service as servicio

router = APIRouter(prefix="/resumen", tags=["Resumen"])


@router.get("", response_model=Resumen)
def resumen(
    usuario: Usuario = Depends(requiere_roles("Administrador")),
    db: Session = Depends(get_db),
):
    """Cifras del tablero de inicio. Solo conteos y listas cortas."""
    return servicio.resumen(db)
