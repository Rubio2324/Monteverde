from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import Conflicto, NoEncontrado, ReglaNegocio
from app.models import Usuario
from app.models.enums import EstadoProceso
from app.repositories import acudiente_repository as repo
from app.repositories import persona_repository as personas
from app.repositories import vinculo_repository as vinculos
from app.schemas.vinculo import AcudienteCreate, AcudienteUpdate
from app.services import auditoria_service as bitacora
from app.services.beneficiario_service import _es_menor
from app.schemas.validadores import error_documento


def _exigir_persona(db: Session, documento: str):
    persona = personas.obtener_persona(db, documento)
    if persona is None:
        raise NoEncontrado("Beneficiario no encontrado")
    return persona


def listar(db: Session, admin: Usuario, documento: str, ip):
    _exigir_persona(db, documento)
    filas = repo.listar(db, documento)
    bitacora.registrar(
        db, "CONSULTAR_ACUDIENTES", "ok", admin.numero_identificacion,
        recurso=documento, ip=ip,
    )
    db.commit()
    return filas


def vincular(db: Session, admin: Usuario, documento: str, datos: AcudienteCreate, ip):
    _exigir_persona(db, documento)
    if datos.numero_identificacion == documento:
        raise ReglaNegocio("Una persona no puede ser su propio acudiente")
    if repo.existe_vinculo(db, datos.numero_identificacion, documento):
        raise Conflicto("Ese acudiente ya esta vinculado al beneficiario")
    campos = datos.model_dump()
    vinculo = campos.pop("vinculo")
    datos_usuario = {
        k: campos.pop(k)
        for k in ("numero_identificacion", "tipo_identificacion", "nombres", "apellidos")
    }
    try:
        vinculos.crear_o_reutilizar_acudiente(db, datos_usuario, campos)
        vinculos.vincular(db, datos.numero_identificacion, documento, vinculo)
        bitacora.registrar(
            db, "VINCULAR_ACUDIENTE", "ok", admin.numero_identificacion,
            recurso=documento, ip=ip,
            detalle=f"acudiente {datos.numero_identificacion} ({vinculo})",
        )
        db.commit()
    except IntegrityError:
        db.rollback()
        raise ReglaNegocio("Datos invalidos: revise el barrio y los demas campos")
    return repo.listar(db, documento)


def desvincular(db: Session, admin: Usuario, documento: str, id_acudiente: str, ip):
    persona = _exigir_persona(db, documento)
    if not repo.existe_vinculo(db, id_acudiente, documento):
        raise NoEncontrado("El acudiente no esta vinculado a este beneficiario")
    estado = personas.estado_vigente_de(db, documento)
    if (
        persona.fecha_nacimiento is not None
        and _es_menor(persona.fecha_nacimiento)
        and estado in (EstadoProceso.admitido, EstadoProceso.matriculado)
        and repo.cantidad(db, documento) <= 1
    ):
        motivo = "No se puede quitar el unico acudiente de un menor admitido o matriculado"
        bitacora.registrar(
            db, "DESVINCULAR_ACUDIENTE", "rechazado", admin.numero_identificacion,
            recurso=documento, ip=ip, detalle=motivo,
        )
        db.commit()
        raise ReglaNegocio(motivo)
    repo.eliminar(db, id_acudiente, documento)
    bitacora.registrar(
        db, "DESVINCULAR_ACUDIENTE", "ok", admin.numero_identificacion,
        recurso=documento, ip=ip, detalle=f"acudiente {id_acudiente}",
    )
    db.commit()


def _resumen(a, u, hijos: list[dict]) -> dict:
    return {
        "numero_identificacion": u.numero_identificacion,
        "tipo_identificacion": u.tipo_identificacion,
        "nombres": u.nombres,
        "apellidos": u.apellidos,
        "telefono": a.telefono,
        "correo": a.correo,
        "ocupacion": a.ocupacion,
        "hijos": hijos,
    }


def _resumen_de(db: Session, documento: str) -> dict:
    a, u = repo.obtener(db, documento)
    return _resumen(a, u, repo.hijos_de(db, [documento])[documento])


def listar_acudientes(db: Session, admin: Usuario, q, page: int, size: int, ip, id_programa=None):
    """Todos los acudientes con los beneficiarios que tienen a cargo."""
    total, filas = repo.listar_todos(db, q, page, size, id_programa)
    hijos = repo.hijos_de(db, [a.numero_identificacion for a, _ in filas])
    items = [_resumen(a, u, hijos[a.numero_identificacion]) for a, u in filas]
    bitacora.registrar(
        db, "LISTAR_ACUDIENTES", "ok", admin.numero_identificacion,
        ip=ip, detalle=f"pagina {page}",
    )
    db.commit()
    return {"total": total, "page": page, "size": size, "items": items}


CAMPOS_USUARIO_ACUDIENTE = {"tipo_identificacion", "nombres", "apellidos"}


def actualizar_acudiente(db: Session, admin: Usuario, documento: str, datos: AcudienteUpdate, ip):
    fila = repo.obtener(db, documento)
    if fila is None:
        raise NoEncontrado("Acudiente no encontrado")
    acudiente, usuario = fila
    cambios = datos.model_dump(exclude_unset=True)
    if not cambios:
        raise ReglaNegocio("No se envio ningun cambio")
    for campo in CAMPOS_USUARIO_ACUDIENTE & cambios.keys():
        if not cambios[campo]:
            raise ReglaNegocio(f"El campo {campo} no puede quedar vacio")
    if cambios.get("tipo_identificacion", usuario.tipo_identificacion) != usuario.tipo_identificacion:
        mensaje = error_documento(cambios["tipo_identificacion"], documento)
        if mensaje:
            raise ReglaNegocio(mensaje)
    for campo, valor in cambios.items():
        if isinstance(valor, str):
            valor = valor.strip() or None
        setattr(usuario if campo in CAMPOS_USUARIO_ACUDIENTE else acudiente, campo, valor)
    bitacora.registrar(
        db, "ACTUALIZAR_ACUDIENTE", "ok", admin.numero_identificacion,
        recurso=documento, ip=ip, detalle="campos: " + ", ".join(sorted(cambios)),
    )
    db.commit()
    return _resumen_de(db, documento)


def cambiar_parentesco(
    db: Session, admin: Usuario, id_acudiente: str, documento: str, vinculo: str, ip
):
    enlace = repo.obtener_vinculo(db, id_acudiente, documento)
    if enlace is None:
        raise NoEncontrado("El acudiente no esta vinculado a ese beneficiario")
    anterior, enlace.vinculo = enlace.vinculo, vinculo.strip()
    bitacora.registrar(
        db, "CAMBIAR_PARENTESCO", "ok", admin.numero_identificacion,
        recurso=documento, ip=ip,
        detalle=f"acudiente {id_acudiente}: {anterior} -> {enlace.vinculo}",
    )
    db.commit()
    return _resumen_de(db, id_acudiente)
