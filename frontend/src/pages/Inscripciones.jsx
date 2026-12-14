import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../api'
import EstadoInscripcion, { ESTADOS_INSCRIPCION } from '../components/EstadoInscripcion'
import { Icono } from '../components/Iconos'
import { Pildoras, Titulo, Vacio } from '../components/UI'
import { useResumen } from '../resumen'
import { fechaHora } from '../util'
import FiltroPrograma from '../components/FiltroPrograma'

const TAMANO = 10

const RESUMEN = [
  ['leidas', 'Leidas'],
  ['nuevas', 'Nuevas'],
  ['procesadas', 'Procesadas'],
  ['revision', 'En revisión'],
  ['error', 'Con error'],
  ['omitidas', 'Ya importadas'],
  ['duplicadas', 'Documento repetido'],
]

export default function Inscripciones() {
  const navegar = useNavigate()
  const [params] = useSearchParams()
  const { resumen, recargar: recargarResumen } = useResumen()
  const [estado, setEstado] = useState(params.get('estado') ?? '')
  const [programa, setPrograma] = useState('')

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
    if (programa) params.set('id_programa', programa)
    setError('')
    api(`/inscripciones?${params}`)
      .then((d) => vigente && setDatos(d))
      .catch((e) => vigente && setError(e.message))
    return () => {
      vigente = false
    }
  }, [estado, programa, page, recarga])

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
          <Titulo>Inscripciones</Titulo>
          <p>
            Pulsa «Importar respuestas» para traer las nuevas del formulario. Los documentos repetidos no se importan y los datos que no cuadran quedan en revisión.
          </p>
        </div>
        <button className="btn btn-grande" onClick={importar} disabled={importando}>
          <Icono nombre="refresh" /> {importando ? 'Importando…' : 'Importar respuestas'}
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

      <div className="filtros-fila">
      <Pildoras
        etiqueta="Filtrar por estado"
        valor={estado}
        onCambio={(v) => {
          setEstado(v)
          setPage(1)
        }}
        opciones={[
          { valor: '', nombre: 'Todas' },
          ...['revision', 'error', 'procesada', 'descartada'].map((valor) => ({
            valor,
            nombre: ESTADOS_INSCRIPCION[valor],
            clase: `ie-${valor}`,
            cuenta: resumen?.inscripciones_por_estado.find((e) => e.clave === valor)?.total,
          })),
        ]}
      />
      <FiltroPrograma valor={programa} onCambio={(v) => { setPrograma(v); setPage(1) }} />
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
              <th>Observación</th>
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
          estado === 'revision' || estado === 'error' ? (
            <Vacio icono="check" titulo="Nada pendiente" texto="No hay inscripciones que necesiten tu atención." />
          ) : (
            <Vacio
              icono="inbox"
              titulo={estado ? 'No hay inscripciones en este estado' : 'Aún no han llegado respuestas'}
              texto={estado ? undefined : 'Cuando alguien envíe el formulario aparecerá aquí en menos de un minuto.'}
            />
          )
        )}

        <div className="paginacion">
          <span>Página {page} de {paginas}</span>
          <div>
            <button className="btn-suave" disabled={page <= 1} onClick={() => setPage(page - 1)}>Anterior</button>
            <button className="btn-suave" disabled={page >= paginas} onClick={() => setPage(page + 1)}>Siguiente</button>
          </div>
        </div>
      </section>
    </>
  )
}
