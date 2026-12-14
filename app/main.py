import asyncio
import logging
from contextlib import asynccontextmanager, suppress

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from app.controllers import (
    academico_controller,
    auditoria_controller,
    auth_controller,
    beneficiario_controller,
    inscripcion_controller,
    vinculo_controller,
    catalogo_controller,
    resumen_controller,
    acudiente_controller,
    colegio_controller,
    profesor_controller,
)
from app.core.config import settings
from app.core.errors import Conflicto, FuenteNoDisponible, NoEncontrado, ReglaNegocio
from app.db.session import engine
from app.services import importacion_automatica

logging.basicConfig(level=logging.INFO, format="%(levelname)s:     %(name)s - %(message)s")
# Sin el detalle de cada consulta a Google (una por minuto)
logging.getLogger("httpx").setLevel(logging.WARNING)


@asynccontextmanager
async def lifespan(app: FastAPI):
    tarea = None
    if settings.importacion_automatica_segundos > 0:
        tarea = asyncio.create_task(
            importacion_automatica.ciclo(settings.importacion_automatica_segundos)
        )
    yield
    if tarea is not None:
        tarea.cancel()
        with suppress(asyncio.CancelledError):
            await tarea


app = FastAPI(title="Monteverde", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)


def _manejador(codigo: int):
    async def manejador(request: Request, exc: Exception):
        return JSONResponse(status_code=codigo, content={"detail": str(exc)})

    return manejador


app.add_exception_handler(NoEncontrado, _manejador(404))
app.add_exception_handler(Conflicto, _manejador(409))
app.add_exception_handler(ReglaNegocio, _manejador(422))
app.add_exception_handler(FuenteNoDisponible, _manejador(503))

app.include_router(auth_controller.router, prefix="/api/v1")
app.include_router(beneficiario_controller.router, prefix="/api/v1")
app.include_router(academico_controller.router, prefix="/api/v1")
app.include_router(auditoria_controller.router, prefix="/api/v1")
app.include_router(inscripcion_controller.router, prefix="/api/v1")
app.include_router(vinculo_controller.router, prefix="/api/v1")
app.include_router(catalogo_controller.router, prefix="/api/v1")
app.include_router(resumen_controller.router, prefix="/api/v1")
app.include_router(acudiente_controller.router, prefix="/api/v1")
app.include_router(colegio_controller.router, prefix="/api/v1")
app.include_router(profesor_controller.router, prefix="/api/v1")


@app.get("/health")
def health():
    with engine.connect() as conn:
        conn.execute(text("SELECT 1"))
    return {"estado": "ok", "base_de_datos": "conectada"}
