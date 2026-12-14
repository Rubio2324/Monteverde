from fastapi import APIRouter, Depends, Request, Response, status
from sqlalchemy.orm import Session

from app.core.deps import get_db, requiere_roles
from app.models import Usuario
from app.schemas.profesor import (
    AsignarPreceptorPendiente,
    AsignarPreceptuado,
    Asignados,
    PreceptorPendiente,
    PreceptuadoAsignado,
    ProfesorCreate,
    ProfesorDetalle,
    ProfesorIn,
)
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


# Antes de /{documento} para que "pendientes" y "formulario" no se tomen como documento
@router.get("/pendientes", response_model=list[PreceptorPendiente])
def pendientes(admin: Usuario = SoloAdmin, db: Session = Depends(get_db)):
    """Preceptores elegidos en el formulario que no estan registrados como preceptores."""
    return servicio.pendientes(db)


@router.post("/pendientes/asignar", response_model=Asignados)
def asignar_pendiente(
    datos: AsignarPreceptorPendiente, request: Request,
    admin: Usuario = SoloAdmin, db: Session = Depends(get_db),
):
    return servicio.asignar_pendiente(
        db, admin, datos.nombre, datos.numero_identificacion_profesor, _ip(request)
    )


@router.get("/formulario", response_model=list[str])
def nombres_para_formulario(admin: Usuario = SoloAdmin, db: Session = Depends(get_db)):
    """Opciones para pegar en la pregunta del preceptor del formulario."""
    return servicio.nombres_para_formulario(db)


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


@router.post("/{documento}/preceptuados", response_model=PreceptuadoAsignado)
def asignar_preceptuado(
    documento: str, datos: AsignarPreceptuado, request: Request,
    admin: Usuario = SoloAdmin, db: Session = Depends(get_db),
):
    """Este profesor pasa a ser el preceptor del beneficiario (cierra el anterior, si habia)."""
    return servicio.asignar_preceptuado(
        db, admin, documento, datos.numero_identificacion_persona, _ip(request)
    )


@router.delete("/{documento}/preceptuados/{documento_persona}", status_code=status.HTTP_204_NO_CONTENT)
def terminar_preceptuado(
    documento: str, documento_persona: str, request: Request,
    admin: Usuario = SoloAdmin, db: Session = Depends(get_db),
):
    """Termina el acompanamiento (queda en el historial con fecha de fin)."""
    servicio.terminar_preceptuado(db, admin, documento, documento_persona, _ip(request))
    return Response(status_code=status.HTTP_204_NO_CONTENT)
