import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../api'
import EstadoInscripcion, { ESTADOS_INSCRIPCION } from '../components/EstadoInscripcion'
import { useResumen } from '../resumen'
import { fechaHora } from '../util'

const TAMANO = 10

const RESUMEN = [
  ['leidas', 'Leidas'],
  ['nuevas', 'Nuevas'],
  ['procesadas', 'Procesadas'],
  ['revision', 'En revisión'],
  ['error', 'Con error'],
  ['omitidas', 'Ya importadas'],
]

export default function Inscripciones() {
  const navegar = useNavigate()
  const [params] = useSearchParams()
  const { recargar: recargarResumen } = useResumen()
  const [estado, setEstado] = useState(params.get('estado') ?? '')

  useEffect(() => {
    setEstado(params.get('estado') ?? '')
    setPage(1)
  }, [params])
  const [page, setPage] = useState(1)
  const [datos, setDatos] = useState(null)
  const [error, setError] = useState('')
  const [importando, setImportando] = useState(false)
  const [resultado, setResultado] = useState(null)
  const [recarga, setRecarga] = useState(0)

  useEffect(() => {
    let vigente = true
    const params = new URLSearchParams({ page, size: TAMANO })
    if (estado) params.set('estado', estado)
    setError('')
    api(`/inscripciones?${params}`)
      .then((d) => vigente && setDatos(d))
      .catch((e) => vigente && setError(e.message))
    return () => {
      vigente = false
    }
  }, [estado, page, recarga])

  async function importar() {
    setImportando(true)
    setResultado(null)
    setError('')
    try {
      const r = await api('/inscripciones/importar', { method: 'POST' })
      setResultado(r)
      setPage(1)
      setRecarga((n) => n + 1)
      recargarResumen()
    } catch (e) {
      setError(e.message)
    } finally {
      setImportando(false)
    }
  }

  const paginas = datos ? Math.max(1, Math.ceil(datos.total / datos.size)) : 1

  return (
    <>
      <div className="cabecera">
        <div>
          <h1>Inscripciones</h1>
          <p>{datos ? `${datos.total} respuestas del formulario` : 'Cargando…'}</p>
        </div>
        <button className="btn" onClick={importar} disabled={importando}>
          {importando ? 'Importando…' : 'Importar respuestas'}
        </button>
      </div>

      {resultado && (
        <section className="glass resumen" aria-live="polite">
          {RESUMEN.map(([clave, etiqueta]) => (
            <div key={clave} className={`resumen-item r-${clave}`}>
              <strong>{resultado[clave]}</strong>
              <span>{etiqueta}</span>
            </div>
          ))}
        </section>
      )}

      <div className="herramientas">
        <select
          value={estado}
          onChange={(e) => {
            setEstado(e.target.value)
            setPage(1)
          }}
        >
          <option value="">Todos los estados</option>
          {Object.entries(ESTADOS_INSCRIPCION).map(([valor, nombre]) => (
            <option key={valor} value={valor}>{nombre}</option>
          ))}
        </select>
      </div>

      {error && <div className="alerta" role="alert">{error}</div>}

      <section className="glass tabla-caja">
        <table className="tabla">
          <thead>
            <tr>
              <th>#</th>
              <th>Respondida</th>
              <th>Documento</th>
              <th>Estado</th>
              <th>Observacion</th>
            </tr>
          </thead>
          <tbody>
            {datos?.items.map((i) => (
              <tr key={i.id} onClick={() => navegar(`/inscripciones/${i.id}`)}>
                <td className="doc">{i.id}</td>
                <td className="doc">{fechaHora(i.fecha_respuesta)}</td>
                <td className="doc">{i.numero_identificacion || '—'}</td>
                <td><EstadoInscripcion valor={i.estado_procesamiento} /></td>
                <td className="observacion">{i.error || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {datos && datos.items.length === 0 && (
          <div className="vacio">
            {estado ? 'No hay inscripciones en este estado' : 'Aun no se han importado respuestas'}
          </div>
        )}

        <div className="paginacion">
          <span>Pagina {page} de {paginas}</span>
          <div>
            <button className="btn-suave" disabled={page <= 1} onClick={() => setPage(page - 1)}>Anterior</button>
            <button className="btn-suave" disabled={page >= paginas} onClick={() => setPage(page + 1)}>Siguiente</button>
          </div>
        </div>
      </section>
    </>
  )
}
