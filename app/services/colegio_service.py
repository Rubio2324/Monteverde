"""Colegios (tabla institucion) con su barrio, asociacion, contactos y beneficiarios.

Las opciones de la pregunta "Colegio del que proviene" del formulario se mantienen
a mano en Google Forms. Por eso esta vista muestra los colegios que llegaron en el
formulario y no estan en el catalogo, para crearlos o asignarlos.
"""
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.adapters import formulario_mapeo as mapeo
from app.core.errors import Conflicto, NoEncontrado, ReglaNegocio
from app.core.textos import normalizar
from app.models import Contacto, Institucion, Usuario
from app.repositories import catalogo_repository as catalogos
from app.repositories import colegio_repository as repo
from app.schemas.colegio import ColegioCreate, ColegioIn, ContactoIn
from app.services import auditoria_service as bitacora


def _resumen(fila) -> dict:
    colegio, barrio, asociacion, contactos, beneficiarios = fila
    localidad = barrio.localidad if barrio else None
    return {
        "id_institucion": colegio.id_institucion,
        "nombre": colegio.nombre,
        "direccion": colegio.direccion,
        "id_barrio": colegio.id_barrio,
        "barrio": barrio.nombre if barrio else None,
        "localidad": localidad.value if localidad else None,
        "localidad_nombre": catalogos.nombre_localidad(localidad) if localidad else None,
        "id_asociacion": colegio.id_asociacion,
        "asociacion": asociacion.nombre if asociacion else None,
        "contactos": contactos,
        "beneficiarios": beneficiarios,
    }


def _contacto(c: Contacto) -> dict:
    return {
        "id_contacto": c.id_contacto, "nombre": c.nombre, "cargo": c.cargo,
        "telefono": c.telefono, "correo": c.correo,
    }


def _detalle(db: Session, id_institucion: int) -> dict:
    fila = repo.obtener(db, id_institucion)
    if fila is None:
        raise NoEncontrado("Colegio no encontrado")
    detalle = _resumen(fila)
    detalle["lista_contactos"] = [_contacto(c) for c in repo.contactos_de(db, id_institucion)]
    detalle["lista_beneficiarios"] = [
        {
            "numero_identificacion": u.numero_identificacion,
            "tipo_identificacion": u.tipo_identificacion,
            "nombres": u.nombres,
            "apellidos": u.apellidos,
            "grado": p.grado,
            "estado": e,
        }
        for p, u, e in repo.beneficiarios_de(db, id_institucion)
    ]
    return detalle


def _guardar(db: Session) -> None:
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise ReglaNegocio("Datos inválidos: revisa el barrio y la asociación")


def _aplicar(db: Session, colegio: Institucion, datos: ColegioIn) -> None:
    nombre = " ".join(datos.nombre.split())
    igual = repo.con_nombre(db, nombre, excluir=colegio.id_institucion)
    if igual is not None:
        raise Conflicto(f"Ya existe el colegio {igual.nombre}")
    colegio.nombre = nombre
    colegio.direccion = (datos.direccion or "").strip() or None
    barrio = (datos.barrio or "").strip()
    if barrio and datos.localidad is None:
        raise ReglaNegocio("Indica la localidad del barrio")
    colegio.id_barrio = (
        catalogos.obtener_o_crear_barrio(db, barrio, datos.localidad).id_barrio if barrio else None
    )
    if (datos.nueva_asociacion or "").strip():
        colegio.id_asociacion = repo.asociacion_con_nombre(db, datos.nueva_asociacion).id_asociacion
    else:
        colegio.id_asociacion = datos.id_asociacion


# ------------------------------------------------------------------ colegios
def listar(db: Session, admin: Usuario, q, localidad, id_asociacion, page, size, ip) -> dict:
    total, filas = repo.listar(db, q, localidad, id_asociacion, page, size)
    bitacora.registrar(db, "LISTAR_COLEGIOS", "ok", admin.numero_identificacion, ip=ip)
    db.commit()
    return {"total": total, "page": page, "size": size, "items": [_resumen(f) for f in filas]}


def consultar(db: Session, admin: Usuario, id_institucion: int, ip) -> dict:
    detalle = _detalle(db, id_institucion)
    bitacora.registrar(
        db, "CONSULTAR_COLEGIO", "ok", admin.numero_identificacion,
        recurso=f"colegio:{id_institucion}", ip=ip,
    )
    db.commit()
    return detalle


def crear(db: Session, admin: Usuario, datos: ColegioCreate, ip) -> dict:
    colegio = Institucion()
    _aplicar(db, colegio, datos)
    db.add(colegio)
    db.flush()
    detalle = f"{colegio.nombre}"
    if datos.asignar_pendiente:
        asignados = _asignar(db, datos.asignar_pendiente, colegio.id_institucion)
        detalle += f"; asignado a {asignados} beneficiarios del formulario ({datos.asignar_pendiente})"
    bitacora.registrar(
        db, "CREAR_COLEGIO", "ok", admin.numero_identificacion,
        recurso=f"colegio:{colegio.id_institucion}", ip=ip, detalle=detalle,
    )
    _guardar(db)
    return _detalle(db, colegio.id_institucion)


def actualizar(db: Session, admin: Usuario, id_institucion: int, datos: ColegioIn, ip) -> dict:
    colegio = db.get(Institucion, id_institucion)
    if colegio is None:
        raise NoEncontrado("Colegio no encontrado")
    anterior = colegio.nombre
    _aplicar(db, colegio, datos)
    detalle = f"nombre: {anterior} -> {colegio.nombre}" if anterior != colegio.nombre else None
    bitacora.registrar(
        db, "ACTUALIZAR_COLEGIO", "ok", admin.numero_identificacion,
        recurso=f"colegio:{id_institucion}", ip=ip, detalle=detalle,
    )
    _guardar(db)
    return _detalle(db, id_institucion)


def eliminar(db: Session, admin: Usuario, id_institucion: int, ip) -> None:
    fila = repo.obtener(db, id_institucion)
    if fila is None:
        raise NoEncontrado("Colegio no encontrado")
    colegio, _, _, _, beneficiarios = fila
    if beneficiarios:
        raise ReglaNegocio(
            f"No se puede eliminar: {beneficiarios} beneficiarios tienen este colegio. "
            "Asígnales otro primero."
        )
    for contacto in repo.contactos_de(db, id_institucion):
        db.delete(contacto)
    db.delete(colegio)
    bitacora.registrar(
        db, "ELIMINAR_COLEGIO", "ok", admin.numero_identificacion,
        recurso=f"colegio:{id_institucion}", ip=ip, detalle=colegio.nombre,
    )
    _guardar(db)


# ------------------------------------------------------------------ contactos
def _contacto_de(db: Session, id_institucion: int, id_contacto: int) -> Contacto:
    contacto = db.get(Contacto, id_contacto)
    if contacto is None or contacto.id_institucion != id_institucion:
        raise NoEncontrado("Contacto no encontrado")
    return contacto


def _llenar(contacto: Contacto, datos: ContactoIn) -> None:
    contacto.nombre = " ".join(datos.nombre.split())
    contacto.cargo = (datos.cargo or "").strip() or None
    contacto.telefono = datos.telefono
    contacto.correo = (datos.correo or "").strip() or None


def crear_contacto(db: Session, admin: Usuario, id_institucion: int, datos: ContactoIn, ip) -> dict:
    if db.get(Institucion, id_institucion) is None:
        raise NoEncontrado("Colegio no encontrado")
    contacto = Contacto(id_institucion=id_institucion)
    _llenar(contacto, datos)
    db.add(contacto)
    db.flush()
    bitacora.registrar(
        db, "CREAR_CONTACTO", "ok", admin.numero_identificacion,
        recurso=f"colegio:{id_institucion}", ip=ip, detalle=contacto.nombre,
    )
    _guardar(db)
    return _contacto(contacto)


def actualizar_contacto(
    db: Session, admin: Usuario, id_institucion: int, id_contacto: int, datos: ContactoIn, ip
) -> dict:
    contacto = _contacto_de(db, id_institucion, id_contacto)
    _llenar(contacto, datos)
    bitacora.registrar(
        db, "ACTUALIZAR_CONTACTO", "ok", admin.numero_identificacion,
        recurso=f"colegio:{id_institucion}", ip=ip, detalle=contacto.nombre,
    )
    _guardar(db)
    return _contacto(contacto)


def eliminar_contacto(db: Session, admin: Usuario, id_institucion: int, id_contacto: int, ip) -> None:
    contacto = _contacto_de(db, id_institucion, id_contacto)
    db.delete(contacto)
    bitacora.registrar(
        db, "ELIMINAR_CONTACTO", "ok", admin.numero_identificacion,
        recurso=f"colegio:{id_institucion}", ip=ip, detalle=contacto.nombre,
    )
    _guardar(db)


# --------------------------------------------- colegios del formulario sin catalogo
def _mencion(registro) -> str | None:
    """Colegio escrito en la respuesta, si no esta vacio ni es "Otro"."""
    nombre = mapeo.mapear_fila(registro.datos or {}).get("colegio")
    if not nombre or normalizar(nombre) in {"otro", "otra", "ninguno"}:
        return None
    return " ".join(nombre.split())


def pendientes(db: Session) -> list[dict]:
    """Colegios del formulario que no estan en el catalogo y tienen beneficiarios sin colegio."""
    grupos: dict[str, dict] = {}
    for registro, persona in repo.inscripciones_con_persona(db):
        nombre = _mencion(registro)
        if nombre is None or catalogos.buscar_institucion(db, nombre) is not None:
            continue
        grupo = grupos.setdefault(
            normalizar(nombre), {"nombre": nombre, "respuestas": 0, "sin_colegio": set()}
        )
        grupo["respuestas"] += 1
        if persona.id_institucion is None:
            grupo["sin_colegio"].add(persona.numero_identificacion)
    return sorted(
        (
            {"nombre": g["nombre"], "respuestas": g["respuestas"], "beneficiarios": len(g["sin_colegio"])}
            for g in grupos.values()
            if g["sin_colegio"]
        ),
        key=lambda g: (-g["beneficiarios"], g["nombre"]),
    )


def _asignar(db: Session, nombre: str, id_institucion: int) -> int:
    """Asigna el colegio a los beneficiarios sin colegio cuya respuesta trae ese nombre."""
    n = normalizar(nombre)
    asignados = set()
    for registro, persona in repo.inscripciones_con_persona(db):
        mencion = _mencion(registro)
        if mencion and normalizar(mencion) == n and persona.id_institucion is None:
            persona.id_institucion = id_institucion
            asignados.add(persona.numero_identificacion)
    db.flush()
    return len(asignados)


def asignar_pendiente(db: Session, admin: Usuario, nombre: str, id_institucion: int, ip) -> dict:
    colegio = db.get(Institucion, id_institucion)
    if colegio is None:
        raise NoEncontrado("Colegio no encontrado")
    asignados = _asignar(db, nombre, id_institucion)
    bitacora.registrar(
        db, "ASIGNAR_COLEGIO", "ok", admin.numero_identificacion,
        recurso=f"colegio:{id_institucion}", ip=ip,
        detalle=f"{asignados} beneficiarios que escribieron «{nombre}» -> {colegio.nombre}",
    )
    _guardar(db)
    return {"asignados": asignados}


def nombres_para_formulario(db: Session) -> list[str]:
    """Nombres del catalogo, uno por opcion, para pegarlos en la pregunta del formulario."""
    return [c["nombre"] for c in catalogos.listar_catalogos(db)["instituciones"]]
