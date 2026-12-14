from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy.orm import Session

from app.core.deps import get_db, requiere_roles
from app.models import Usuario
from app.schemas.vinculo import (
    AcudienteResumen,
    AcudienteUpdate,
    CorreccionDocumento,
    DocumentoCorregido,
    PaginaAcudientes,
    VinculoUpdate,
)
from app.services import documento_service
from app.services import vinculo_service as servicio

router = APIRouter(prefix="/acudientes", tags=["Acudientes"])
SoloAdmin = Depends(requiere_roles("Administrador"))


def _ip(request: Request) -> str | None:
    return request.client.host if request.client else None


@router.get("", response_model=PaginaAcudientes)
def listar(
    request: Request,
    q: str | None = Query(default=None, max_length=100),
    id_programa: int | None = None,
    page: int = Query(default=1, ge=1),
    size: int = Query(default=24, ge=1, le=100),
    admin: Usuario = Depends(requiere_roles("Administrador")),
    db: Session = Depends(get_db),
):
    """Acudientes con sus beneficiarios a cargo. Busca por documento o nombre del acudiente o de un hijo."""
    ip = request.client.host if request.client else None
    return servicio.listar_acudientes(db, admin, q, page, size, ip, id_programa)


@router.patch("/{documento}", response_model=AcudienteResumen)
def actualizar(
    documento: str,
    datos: AcudienteUpdate,
    request: Request,
    admin: Usuario = SoloAdmin,
    db: Session = Depends(get_db),
):
    """Edita los datos del acudiente (no su numero de documento)."""
    return servicio.actualizar_acudiente(db, admin, documento, datos, _ip(request))


@router.patch("/{documento}/beneficiarios/{documento_beneficiario}", response_model=AcudienteResumen)
def cambiar_parentesco(
    documento: str,
    documento_beneficiario: str,
    datos: VinculoUpdate,
    request: Request,
    admin: Usuario = SoloAdmin,
    db: Session = Depends(get_db),
):
    """Cambia el parentesco del acudiente con uno de sus beneficiarios."""
    return servicio.cambiar_parentesco(
        db, admin, documento, documento_beneficiario, datos.vinculo, _ip(request)
    )


@router.patch("/{documento}/documento", response_model=DocumentoCorregido)
def corregir_documento(
    documento: str,
    datos: CorreccionDocumento,
    request: Request,
    admin: Usuario = SoloAdmin,
    db: Session = Depends(get_db),
):
    """Corrige un documento mal digitado; conserva vinculos, roles y trazabilidad."""
    nuevo = documento_service.corregir(
        db, admin, documento, datos.numero_identificacion, datos.tipo_identificacion,
        "acudiente", _ip(request),
    )
    return {"numero_identificacion": nuevo}
