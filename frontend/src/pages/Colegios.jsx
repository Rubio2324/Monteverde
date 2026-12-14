import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api'
import { useCatalogos } from '../catalogos'
import AsignarColegio from '../components/AsignarColegio'
import { AYUDA_FORMULARIO, copiarListaFormulario } from '../components/colegiosUtil'
import EditarColegio from '../components/EditarColegio'
import { Icono } from '../components/Iconos'
import { Titulo, Vacio } from '../components/UI'

const TAMANO = 20
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`

export default function Colegios() {
  const navegar = useNavigate()
  const cat = useCatalogos()
  const [texto, setTexto] = useState('')
  const [busqueda, setBusqueda] = useState('')
  const [localidad, setLocalidad] = useState('')
  const [asociacion, setAsociacion] = useState('')
  const [page, setPage] = useState(1)
  const [datos, setDatos] = useState(null)
  const [pendientes, setPendientes] = useState([])
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')
  const [creando, setCreando] = useState(null) // {} nuevo, { pendiente } desde el formulario
  const [asignando, setAsignando] = useState(null)
  const [recarga, setRecarga] = useState(0)

  useEffect(() => {
    const t = setTimeout(() => {
      setBusqueda(texto.trim())
      setPage(1)
    }, 400)
    return () => clearTimeout(t)
  }, [texto])

  useEffect(() => {
    let vigente = true
    const params = new URLSearchParams({ page, size: TAMANO })
    if (busqueda) params.set('q', busqueda)
    if (localidad) params.set('localidad', localidad)
    if (asociacion) params.set('id_asociacion', asociacion)
    setError('')
    api(`/colegios?${params}`)
      .then((d) => vigente && setDatos(d))
      .catch((e) => vigente && setError(e.message))
    return () => {
      vigente = false
    }
  }, [busqueda, localidad, asociacion, page, recarga])

  const cargarPendientes = useCallback(() => {
    api('/colegios/pendientes').then(setPendientes).catch(() => {})
  }, [])
  useEffect(cargarPendientes, [cargarPendientes, recarga])

  async function copiar() {
    try {
      const n = await copiarListaFormulario()
      setAviso(`Se copiaron ${plural(n, 'colegio', 'colegios')}. ${AYUDA_FORMULARIO}`)
    } catch (e) {
      setError(e.message)
    }
  }

  function creado(colegio) {
    setCreando(null)
    setRecarga((n) => n + 1)
    setAviso(`Se creó «${colegio.nombre}». Recuerda agregarlo como opción en el formulario de Google: pulsa «Copiar lista para el formulario».`)
  }

  const paginas = datos ? Math.max(1, Math.ceil(datos.total / datos.size)) : 1
  const filtrando = busqueda || localidad || asociacion

  return (
    <>
      <div className="cabecera">
        <div>
          <Titulo>Colegios</Titulo>
          <p>
            Colegios de donde vienen los beneficiarios, con su barrio, asociación y contactos. Las opciones del
            formulario de Google se actualizan a mano con la lista que copias aquí.
          </p>
        </div>
        <div className="acciones">
          <button className="btn-suave" onClick={copiar}><Icono nombre="inbox" /> Copiar lista para el formulario</button>
          <button className="btn btn-grande" onClick={() => setCreando({})}><Icono nombre="plus" /> Nuevo colegio</button>
        </div>
      </div>

      {aviso && (
        <div className="aviso-exito aviso-cerrable" role="status">
          <Icono nombre="check" /> <span>{aviso}</span>
          <button className="btn-icono sin-borde" onClick={() => setAviso('')} title="Cerrar"><Icono nombre="close" /></button>
        </div>
      )}

      {pendientes.length > 0 && (
        <section className="glass del-formulario colegios-pendientes">
          <span className="dato-titulo">
            <Icono nombre="alert" /> Llegaron en el formulario y no están en el catálogo
          </span>
          <p className="tenue pequeno">
            Créalos con su información o, si es un colegio que ya existe escrito distinto, asígnalo. En los dos casos
            sus beneficiarios quedan con el colegio.
          </p>
          <ul className="filas">
            {pendientes.map((p) => (
              <li key={p.nombre}>
                <div className="fila-estatica">
                  <span className="fila-icono"><Icono nombre="colegio" /></span>
                  <span className="fila-texto">
                    <strong>{p.nombre}</strong>
                    <span>
                      {plural(p.respuestas, 'respuesta', 'respuestas')} · {plural(p.beneficiarios, 'beneficiario', 'beneficiarios')} sin colegio
                    </span>
                  </span>
                  <button className="btn-suave" onClick={() => setAsignando(p)}>Es uno que ya existe</button>
                  <button className="btn" onClick={() => setCreando({ pendiente: p.nombre })}>Crear colegio</button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="herramientas">
        <div className="campo-busqueda">
          <Icono nombre="search" />
          <input placeholder="Buscar colegio por nombre" value={texto} onChange={(e) => setTexto(e.target.value)} />
        </div>
        <select value={localidad} onChange={(e) => { setLocalidad(e.target.value); setPage(1) }} aria-label="Filtrar por localidad">
          <option value="">Todas las localidades</option>
          {cat?.localidades.map((l) => <option key={l.id} value={l.id}>{l.nombre}</option>)}
        </select>
        <select value={asociacion} onChange={(e) => { setAsociacion(e.target.value); setPage(1) }} aria-label="Filtrar por asociación">
          <option value="">Todas las asociaciones</option>
          {cat?.asociaciones?.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
        </select>
      </div>

      {error && <div className="alerta" role="alert">{error}</div>}

      <section className="glass tabla-caja">
        <table className="tabla">
          <thead>
            <tr>
              <th>Colegio</th>
              <th>Barrio · Localidad</th>
              <th>Asociación</th>
              <th className="col-conteo">Contactos</th>
              <th className="col-conteo">Beneficiarios</th>
            </tr>
          </thead>
          <tbody>
            {datos?.items.map((c) => (
              <tr key={c.id_institucion} onClick={() => navegar(`/colegios/${c.id_institucion}`)}>
                <td className="nombre">
                  <span className="celda-persona">
                    <span className="fila-icono"><Icono nombre="colegio" /></span>
                    <span className="fila-texto">
                      <strong>{c.nombre}</strong>
                      {c.direccion && <span>{c.direccion}</span>}
                    </span>
                  </span>
                </td>
                <td>{c.barrio ? `${c.barrio} · ${c.localidad_nombre}` : <span className="tenue">Sin dato</span>}</td>
                <td>{c.asociacion || <span className="tenue">Ninguna</span>}</td>
                <td className="col-conteo">
                  <span className={`celda-conteo${c.contactos ? '' : ' cero'}`}><Icono nombre="telefono" /> {c.contactos}</span>
                </td>
                <td className="col-conteo">
                  <span className={`celda-conteo${c.beneficiarios ? '' : ' cero'}`}><Icono nombre="users" /> {c.beneficiarios}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {datos && datos.items.length === 0 && (
          filtrando ? (
            <Vacio icono="search" titulo="Sin resultados" texto="Prueba con otro nombre, localidad o asociación." />
          ) : (
            <Vacio icono="colegio" titulo="Aún no hay colegios" texto="Crea el primero o revisa los que llegaron en el formulario." onAccion={() => setCreando({})} accion="Nuevo colegio" />
          )
        )}
        {datos && datos.total > 0 && (
          <div className="paginacion">
            <span className="tenue">Página {page} de {paginas} · {plural(datos.total, 'colegio', 'colegios')}</span>
            <div>
              <button className="btn-suave" disabled={page <= 1} onClick={() => setPage(page - 1)}>Anterior</button>
              <button className="btn-suave" disabled={page >= paginas} onClick={() => setPage(page + 1)}>Siguiente</button>
            </div>
          </div>
        )}
      </section>

      {creando && (
        <EditarColegio pendiente={creando.pendiente} onCerrar={() => setCreando(null)} onGuardado={creado} />
      )}
      {asignando && (
        <AsignarColegio
          pendiente={asignando}
          onCerrar={() => setAsignando(null)}
          onGuardado={(n) => {
            setAsignando(null)
            setRecarga((x) => x + 1)
            setAviso(`Se asignó el colegio a ${plural(n, 'beneficiario', 'beneficiarios')}.`)
          }}
        />
      )}
    </>
  )
}
