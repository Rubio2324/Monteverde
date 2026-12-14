import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../api'
import Estado from '../components/Estado'
import { Icono } from '../components/Iconos'
import { Avatar, Titulo, Vacio } from '../components/UI'

const TAMANO = 24

// Edad cumplida a partir de la fecha de nacimiento (AAAA-MM-DD)
function edad(iso) {
  if (!iso) return null
  const [a, m, d] = iso.split('-').map(Number)
  const hoy = new Date()
  let anios = hoy.getFullYear() - a
  if (hoy.getMonth() + 1 < m || (hoy.getMonth() + 1 === m && hoy.getDate() < d)) anios -= 1
  return anios
}

function Hijo({ h }) {
  const anios = edad(h.fecha_nacimiento)
  return (
    <li>
      <Link to={`/beneficiarios/${h.numero_identificacion}`} className="hijo">
        <Avatar nombres={h.nombres} apellidos={h.apellidos} />
        <span className="fila-texto">
          <strong>{h.nombres} {h.apellidos}</strong>
          <span>
            {h.vinculo} · {h.tipo_identificacion} {h.numero_identificacion}
            {anios !== null && ` · ${anios} ${anios === 1 ? 'año' : 'años'}`}
          </span>
        </span>
        <Estado valor={h.estado} />
      </Link>
    </li>
  )
}

function TarjetaAcudiente({ a, i }) {
  const n = a.hijos.length
  return (
    <article className="glass acudiente-tarjeta aparecer" style={{ '--i': Math.min(i, 8) }}>
      <div className="acudiente-cab">
        <Avatar nombres={a.nombres} apellidos={a.apellidos} />
        <div className="acudiente-nombre">
          <strong>{a.nombres} {a.apellidos}</strong>
          <span>{a.tipo_identificacion} {a.numero_identificacion}{a.ocupacion ? ` · ${a.ocupacion}` : ''}</span>
        </div>
        <span className="acudiente-cuenta" title="Beneficiarios a cargo">
          <Icono nombre="users" /> {n}
        </span>
      </div>

      <div className="acudiente-contacto">
        {a.telefono && (
          <a href={`tel:${a.telefono}`}><Icono nombre="telefono" />{a.telefono}</a>
        )}
        {a.correo && (
          <a href={`mailto:${a.correo}`}><Icono nombre="correo" />{a.correo}</a>
        )}
        {!a.telefono && !a.correo && <span className="tenue">Sin datos de contacto</span>}
      </div>

      <div className="acudiente-hijos">
        <span className="acudiente-hijos-titulo">
          {n === 0 ? 'Sin beneficiarios vinculados' : n === 1 ? 'Beneficiario a cargo' : `${n} beneficiarios a cargo`}
        </span>
        {n > 0 && (
          <ul className="filas">
            {a.hijos.map((h) => <Hijo key={h.numero_identificacion} h={h} />)}
          </ul>
        )}
      </div>
    </article>
  )
}

export default function Acudientes() {
  const [params, setParams] = useSearchParams()
  const [texto, setTexto] = useState(params.get('q') ?? '')
  const [busqueda, setBusqueda] = useState(params.get('q') ?? '')
  const [page, setPage] = useState(1)
  const [datos, setDatos] = useState(null)
  const [error, setError] = useState('')

  // Espera a que el usuario deje de escribir antes de consultar
  useEffect(() => {
    const t = setTimeout(() => {
      const q = texto.trim()
      setBusqueda(q)
      setPage(1)
      setParams(q ? { q } : {}, { replace: true })
    }, 450)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [texto])

  useEffect(() => {
    let vigente = true
    const consulta = new URLSearchParams({ page, size: TAMANO })
    if (busqueda) consulta.set('q', busqueda)
    setError('')
    api(`/acudientes?${consulta}`)
      .then((d) => vigente && setDatos(d))
      .catch((e) => vigente && setError(e.message))
    return () => {
      vigente = false
    }
  }, [busqueda, page])

  const paginas = datos ? Math.max(1, Math.ceil(datos.total / datos.size)) : 1
  const total = datos?.total ?? 0

  return (
    <>
      <div className="cabecera">
        <div>
          <Titulo>Acudientes</Titulo>
          <p>
            {datos
              ? `${total} ${total === 1 ? 'acudiente' : 'acudientes'}${busqueda ? ` que coinciden con “${busqueda}”` : ' registrados'}, cada uno con los beneficiarios que tiene a cargo.`
              : 'Cargando…'}
          </p>
        </div>
      </div>

      <div className="herramientas">
        <div className="campo-busqueda">
          <Icono nombre="search" />
          <input
            placeholder="Buscar por documento o nombre del acudiente o de un beneficiario"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
          />
        </div>
      </div>

      {error && <div className="alerta" role="alert">{error}</div>}

      {datos && datos.items.length === 0 && (
        <section className="glass">
          {busqueda ? (
            <Vacio icono="search" titulo="Sin resultados" texto="Prueba con otro nombre o documento." />
          ) : (
            <Vacio
              icono="familia"
              titulo="Aún no hay acudientes"
              texto="Se crean al importar una inscripción o al vincular uno desde la ficha de un beneficiario."
              accion="Ir a beneficiarios"
              a="/beneficiarios"
            />
          )}
        </section>
      )}

      {datos && datos.items.length > 0 && (
        <>
          <div className="acudientes-rejilla">
            {datos.items.map((a, i) => <TarjetaAcudiente key={a.numero_identificacion} a={a} i={i} />)}
          </div>
          {paginas > 1 && (
            <div className="paginacion glass">
              <span>Página {page} de {paginas}</span>
              <div>
                <button className="btn-suave" disabled={page <= 1} onClick={() => setPage(page - 1)}>Anterior</button>
                <button className="btn-suave" disabled={page >= paginas} onClick={() => setPage(page + 1)}>Siguiente</button>
              </div>
            </div>
          )}
        </>
      )}
    </>
  )
}
