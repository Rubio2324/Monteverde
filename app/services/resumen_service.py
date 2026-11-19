from datetime import date

from sqlalchemy.orm import Session

from app.models.enums import EstadoProceso
from app.repositories import resumen_repository as repo

ESTADOS_INSCRIPCION = ["procesada", "revision", "error", "descartada", "pendiente"]


def _meses_atras(hoy: date, n: int) -> list[date]:
    """Primer dia de los ultimos n meses, del mas antiguo al actual."""
    meses = []
    anio, mes = hoy.year, hoy.month
    for _ in range(n):
        meses.append(date(anio, mes, 1))
        mes -= 1
        if mes == 0:
            anio, mes = anio - 1, 12
    return list(reversed(meses))


def resumen(db: Session) -> dict:
    hoy = date.today()
    meses = _meses_atras(hoy, 12)
    por_mes = repo.inscripciones_por_mes(db, meses[0])
    estados = repo.por_estado(db)
    inscripciones = repo.inscripciones_por_estado(db)
    return {
        "beneficiarios": repo.total_beneficiarios(db),
        "nuevos_mes": repo.nuevos_desde(db, meses[-1]),
        "menores": repo.menores(db, hoy),
        "por_estado": [
            {"clave": e.value, "total": estados.get(e.value, 0)} for e in EstadoProceso
        ],
        "por_programa": [{"clave": n, "total": t} for n, t in repo.por_programa(db)],
        "inscripciones_por_mes": [{"mes": m, "total": por_mes.get(m, 0)} for m in meses],
        "inscripciones_por_estado": [
            {"clave": e, "total": inscripciones.get(e, 0)} for e in ESTADOS_INSCRIPCION
        ],
        "pendientes": inscripciones.get("revision", 0) + inscripciones.get("error", 0),
        "matriculados_sin_curso": repo.matriculados_sin_curso(db),
        "ultimas_inscripciones": [
            {
                "id": i.id,
                "fecha": i.fecha_respuesta or i.fecha_importacion,
                "estado": i.estado_procesamiento,
                "numero_identificacion": i.numero_identificacion,
                "nombre": f"{nombres} {apellidos}" if nombres else None,
            }
            for i, nombres, apellidos in repo.ultimas_inscripciones(db)
        ],
        "cursos": repo.total_cursos(db),
        "cursos_vigentes": repo.cursos_vigentes(db, hoy),
        "matriculas": repo.total_matriculas(db),
        "proximos_cursos": [
            {
                "id_curso": c.id_curso,
                "nombre": c.nombre,
                "programa": programa,
                "fecha_inicio": c.fecha_inicio,
                "fecha_fin": c.fecha_fin,
                "dia": c.dia,
                "hora_inicio": c.hora_inicio,
                "hora_fin": c.hora_fin,
                "matriculados": matriculados,
            }
            for c, programa, matriculados in repo.proximos_cursos(db, hoy)
        ],
    }
