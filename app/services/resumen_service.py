from datetime import date

from sqlalchemy.orm import Session

from app.models.enums import EstadoProceso
from app.repositories import persona_repository as personas
from app.repositories import resumen_repository as repo

ESTADOS_INSCRIPCION = ["procesada", "revision", "error", "duplicada", "descartada", "pendiente"]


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
        "beneficiarios_en_revision": personas.contar_en_revision(db, hoy),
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


ESTADOS_CURSO = ["en_curso", "por_iniciar", "finalizado", "sin_fechas"]


def _estado_curso(curso, hoy: date) -> tuple[str, float | None]:
    """Estado del curso segun sus fechas y fraccion del periodo ya transcurrida."""
    inicio, fin = curso.fecha_inicio, curso.fecha_fin
    if inicio and hoy < inicio:
        return "por_iniciar", 0.0
    if fin and hoy > fin:
        return "finalizado", 1.0
    if inicio and fin:
        dias = (fin - inicio).days or 1
        return "en_curso", round((hoy - inicio).days / dias, 3)
    if inicio:
        return "en_curso", None
    return "sin_fechas", None


def _num(valor) -> float | None:
    return round(float(valor), 2) if valor is not None else None


def resumen_cursos(db: Session) -> dict:
    hoy = date.today()
    cursos = []
    for c, programa, nombres, apellidos, matr, asis, aprob, reprob, nota in repo.estadisticas_cursos(db):
        estado, avance = _estado_curso(c, hoy)
        cursos.append(
            {
                "id_curso": c.id_curso,
                "nombre": c.nombre,
                "id_programa": c.id_programa,
                "programa": programa,
                "profesor": f"{nombres} {apellidos}",
                "numero_identificacion_profesor": c.numero_identificacion_profesor,
                "dia": c.dia,
                "hora_inicio": c.hora_inicio,
                "hora_fin": c.hora_fin,
                "fecha_inicio": c.fecha_inicio,
                "fecha_fin": c.fecha_fin,
                "es_calificable": c.es_calificable,
                "estado": estado,
                "avance": avance,
                "matriculados": matr,
                "asistencia_promedio": _num(asis),
                "aprobados": aprob,
                "reprobados": reprob,
                "nota_promedio": _num(nota),
            }
        )
    matriculas = sum(c["matriculados"] for c in cursos)
    aprobados = sum(c["aprobados"] for c in cursos)
    reprobados = sum(c["reprobados"] for c in cursos)
    con_asistencia = [c for c in cursos if c["asistencia_promedio"] is not None]
    ponderada = (
        sum(c["asistencia_promedio"] * c["matriculados"] for c in con_asistencia)
        / sum(c["matriculados"] for c in con_asistencia)
        if con_asistencia
        else None
    )
    programas: dict[str, int] = {}
    for c in cursos:
        programas[c["programa"]] = programas.get(c["programa"], 0) + c["matriculados"]
    return {
        "hoy": hoy,
        "total": len(cursos),
        "por_estado": [
            {"clave": e, "total": sum(1 for c in cursos if c["estado"] == e)} for e in ESTADOS_CURSO
        ],
        "matriculas": matriculas,
        "promedio_por_curso": round(matriculas / len(cursos), 1) if cursos else 0,
        "asistencia_promedio": _num(ponderada),
        "aprobados": aprobados,
        "reprobados": reprobados,
        "sin_resultado": sum(
            c["matriculados"] - c["aprobados"] - c["reprobados"] for c in cursos if c["es_calificable"]
        ),
        "por_programa": [{"clave": k, "total": v} for k, v in sorted(programas.items())],
        "cursos": cursos,
    }
