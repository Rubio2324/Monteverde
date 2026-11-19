"""Importacion automatica de inscripciones (consulta periodica de la hoja)."""
import asyncio
import logging

from starlette.concurrency import run_in_threadpool

from app.core.errors import FuenteNoDisponible
from app.db.session import SessionLocal
from app.services import importador_service

log = logging.getLogger("monteverde.importacion")


def _ejecutar() -> None:
    with SessionLocal() as db:
        try:
            importador_service.importar(db, None, None, automatica=True)
        except FuenteNoDisponible as e:
            log.warning("Importacion automatica: fuente no disponible (%s)", e)
        except Exception:
            db.rollback()
            log.exception("Importacion automatica: error inesperado")


async def ciclo(intervalo_segundos: int) -> None:
    log.info("Importacion automatica activa: cada %s segundos", intervalo_segundos)
    while True:
        await run_in_threadpool(_ejecutar)
        await asyncio.sleep(intervalo_segundos)
