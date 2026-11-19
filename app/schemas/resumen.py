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
    ultimas_inscripciones: list[InscripcionReciente]
    cursos: int
    cursos_vigentes: int
    matriculas: int
    proximos_cursos: list[CursoProximo]
