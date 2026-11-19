"""Pruebas del contrato entre el formulario de Google y el sistema.

Ejecutar desde la raiz del proyecto: python -m pytest
"""
import json
import re
from datetime import date
from pathlib import Path

from app.adapters import formulario_mapeo as mapeo
from app.core.textos import normalizar
from app.models.enums import Localidad

RAIZ = Path(__file__).resolve().parent.parent
DATOS = json.loads((RAIZ / "datos_prueba" / "inscripciones_prueba.json").read_text("utf-8"))
SCRIPT = (RAIZ / "integraciones" / "google_forms" / "crear_formulario.gs").read_text("utf-8")
NAVEGACION = {"¿El aspirante es menor de edad?", "¿Desea registrar un segundo acudiente?"}


def _mapeada(columna: str) -> bool:
    return any(normalizar(columna).startswith(p) for _, p in mapeo._PREFIJOS)


def _titulos_del_script() -> set[str]:
    titulos = set(re.findall(r"(?:texto|lista|opciones)\(form, '([^']+)',", SCRIPT))
    titulos |= set(re.findall(r"setTitle\('([^']+)'\)\s*\.set(?:Includes|Choice|HelpText)", SCRIPT))
    titulos.add("Autorización de tratamiento de datos personales")
    titulos.add("Si es católico, ¿qué sacramentos ha recibido?")
    for campo in re.findall(r"(?:texto|lista)\(form, '([^']+) ' \+ sufijo", SCRIPT):
        titulos.add(f"{campo} del acudiente principal")
        titulos.add(f"{campo} del segundo acudiente")
    return titulos


def test_todas_las_columnas_se_mapean_salvo_navegacion():
    for fila in DATOS:
        sin_mapeo = {c for c in fila if not _mapeada(c)}
        assert sin_mapeo == NAVEGACION


def test_cada_clave_del_mapeo_tiene_pregunta_en_el_script():
    claves_con_pregunta = {
        clave
        for titulo in _titulos_del_script()
        for clave, prefijo in mapeo._PREFIJOS
        if normalizar(titulo).startswith(prefijo)
    }
    # La foto y el boletin se agregan a mano; la marca temporal la pone Google
    esperadas = {c for c, _ in mapeo.TITULOS} - {"foto", "boletin", "marca_temporal"}
    assert esperadas <= claves_con_pregunta


def test_ningun_titulo_es_prefijo_de_otro():
    prefijos = [p for _, p in mapeo._PREFIJOS]
    assert not [(a, b) for a in prefijos for b in prefijos if a != b and a.startswith(b)]


def test_valores_del_formulario():
    d = mapeo.mapear_fila(DATOS[0])
    assert mapeo.es_si(d["autorizacion"])
    assert not mapeo.es_si("No autorizo")
    assert mapeo.parsear_fecha(d["fecha_nacimiento"]) == date(2012, 3, 15)
    assert mapeo.fecha_marca(d) is not None
    assert d["acudiente1_parentesco"] == "Madre"
    assert d["acudiente2_documento"] == "5300000002"


def test_tipos_de_documento():
    assert mapeo.tipo_documento("Tarjeta de identidad") == "TI"
    assert mapeo.tipo_documento("Cédula de ciudadanía") == "CC"
    assert mapeo.tipo_documento("Permiso por protección temporal (PPT)") == "PPT"
    assert mapeo.tipo_documento("Pasaporte") == "PA"


def test_localidades_con_tildes():
    assert mapeo.localidad("Antonio Nariño") == Localidad.Antonio_Narino
    assert mapeo.localidad("Ciudad Bolívar") == Localidad.Ciudad_Bolivar
    assert mapeo.localidad("Usaquén") == Localidad.Usaquen


def test_estrato_y_sacramentos():
    assert mapeo.estrato("2") == 2
    assert mapeo.estrato("9") is None
    assert mapeo.sacramentos("Bautismo, Primera comunión") == (True, True)
    assert mapeo.sacramentos("Ninguno") == (False, False)


def test_identificadores_unicos():
    ids = {mapeo.identificador(mapeo.mapear_fila(f), f) for f in DATOS}
    assert len(ids) == len(DATOS)
