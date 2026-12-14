from datetime import date, datetime, time

from pydantic import BaseModel


class Conteo(BaseModel):
    clave: str
    total: int


class Mes(BaseModel):
    mes: date
    total: int


class InscripcionReciente(BaseModel):
    id: int
    fecha: datetime | None
    estado: str
    numero_identificacion: str | None
    nombre: str | None


class CursoProximo(BaseModel):
    id_curso: int
    nombre: str
    programa: str
    fecha_inicio: date | None
    fecha_fin: date | None
    dia: str | None
    hora_inicio: time | None
    hora_fin: time | None
    matriculados: int


class Resumen(BaseModel):
    beneficiarios: int
    nuevos_mes: int
    menores: int
    por_estado: list[Conteo]
    por_programa: list[Conteo]
    inscripciones_por_mes: list[Mes]
    inscripciones_por_estado: list[Conteo]
    pendientes: int
    matriculados_sin_curso: int = 0
    beneficiarios_en_revision: int = 0
    ultimas_inscripciones: list[InscripcionReciente]
    cursos: int
    cursos_vigentes: int
    matriculas: int
    proximos_cursos: list[CursoProximo]


class CursoEstadistica(BaseModel):
    id_curso: int
    nombre: str
    id_programa: int
    programa: str
    profesor: str
    numero_identificacion_profesor: str | None = None
    dia: str | None
    hora_inicio: time | None
    hora_fin: time | None
    fecha_inicio: date | None
    fecha_fin: date | None
    es_calificable: bool
    estado: str  # por_iniciar | en_curso | finalizado | sin_fechas
    avance: float | None  # 0..1 del periodo transcurrido
    matriculados: int
    asistencia_promedio: float | None
    aprobados: int
    reprobados: int
    nota_promedio: float | None


class ResumenCursos(BaseModel):
    hoy: date
    total: int
    por_estado: list[Conteo]
    matriculas: int
    promedio_por_curso: float
    asistencia_promedio: float | None
    aprobados: int
    reprobados: int
    sin_resultado: int
    por_programa: list[Conteo]
    cursos: list[CursoEstadistica]
