from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.deps import get_db, requiere_roles
from app.models import Usuario
from app.schemas.resumen import Resumen, ResumenCursos
from app.services import resumen_service as servicio

router = APIRouter(prefix="/resumen", tags=["Resumen"])


@router.get("", response_model=Resumen)
def resumen(
    usuario: Usuario = Depends(requiere_roles("Administrador")),
    db: Session = Depends(get_db),
):
    """Cifras del tablero de inicio. Solo conteos y listas cortas."""
    return servicio.resumen(db)


@router.get("/cursos", response_model=ResumenCursos)
def resumen_cursos(
    usuario: Usuario = Depends(requiere_roles("Administrador")),
    db: Session = Depends(get_db),
):
    """Cifras de la oferta academica: matriculas, asistencia y resultados por curso."""
    return servicio.resumen_cursos(db)
