import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api'
import Estado from '../components/Estado'
import EstadoInscripcion from '../components/EstadoInscripcion'
import { useResumen } from '../resumen'
import { fechaHora } from '../util'
import { Avatar, Titulo } from '../components/UI'

const DESCARTABLES = ['revision', 'error']

function texto(valor) {
  if (valor === null || valor === undefined || valor === '') return '—'
  if (typeof valor === 'object') return JSON.stringify(valor)
  return String(valor)
}

export default function InscripcionDetalle() {
  const { id } = useParams()
  const [ins, setIns] = useState(null)
  const [error, setError] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [enviando, setEnviando] = useState(false)
  const { recargar: recargarResumen } = useResumen()

  const cargar = useCallback(async () => {
    try {
      setIns(await api(`/inscripciones/${id}`))
      setError('')
    } catch (e) {
      setError(e.message)
    }
  }, [id])

  useEffect(() => {
    cargar()
  }, [cargar])

  // accion: 'descartar' (no aplica) o 'atender' (ya se resolvio el caso)
  async function cerrar(accion) {
    setMensaje('')
    setEnviando(true)
    try {
      await api(`/inscripciones/${id}/${accion}`, { method: 'PATCH' })
      await cargar()
      recargarResumen()
    } catch (e) {
      setMensaje(e.message)
    } finally {
      setEnviando(false)
    }
  }

  if (!ins) {
    return (
      <>
        <Link to="/inscripciones" className="volver">← Inscripciones</Link>
        {error ? <div className="alerta" role="alert">{error}</div> : <p className="tenue">Cargando…</p>}
      </>
    )
  }

  const procesada = ins.estado_procesamiento === 'procesada'
  const descartable = DESCARTABLES.includes(ins.estado_procesamiento)
  // El backend dice si ya hay un beneficiario con el documento de la respuesta
  const existente = ins.beneficiario

  return (
    <>
      <Link to="/inscripciones" className="volver">← Inscripciones</Link>

      <section className="glass encabezado-ficha">
        <div>
          <Titulo>Inscripción #{ins.id}</Titulo>
          <p className="tenue">
            Respondida {fechaHora(ins.fecha_respuesta)} · importada {fechaHora(ins.fecha_importacion)}
          </p>
        </div>
        <div className="acciones">
          <EstadoInscripcion valor={ins.estado_procesamiento} />
          {existente && (
            <Link to={`/beneficiarios/${existente.numero_identificacion}`} className="btn-suave">Ver beneficiario</Link>
          )}
        </div>
      </section>

      <div className="ficha-rejilla">
        <section className="glass seccion">
          <h2>Resultado del procesamiento</h2>
          <div className="datos">
            <div className="dato">
              <span>Documento</span>
              <strong>{ins.numero_identificacion || '—'}</strong>
            </div>
            <div className="dato">
              <span>Identificador de respuesta</span>
              <strong className="doc">{ins.id_respuesta}</strong>
            </div>
            <div className="dato ancho">
              <span>{procesada ? 'Avisos' : 'Motivo'}</span>
              <strong>{ins.error || (procesada ? 'Sin avisos' : '—')}</strong>
            </div>
          </div>

          {descartable && existente && (
            <div className="mini-form">
              <span className="dato-titulo">Ya registrado con este documento</span>
              <Link to={`/beneficiarios/${existente.numero_identificacion}`} className="persona-existente">
                <Avatar nombres={existente.nombres} apellidos={existente.apellidos} />
                <span className="fila-texto">
                  <strong>{existente.nombres} {existente.apellidos}</strong>
                  <span>{existente.numero_identificacion}</span>
                </span>
                <Estado valor={existente.estado} />
              </Link>
              <p className="tenue pequeno">
                Revisa en su ficha que sea la misma persona y corrige lo que haga falta. Cuando
                termines, marca esta respuesta como atendida para que deje de pedir revisión.
              </p>
              <div className="fila-acciones">
                <Link to={`/beneficiarios/${existente.numero_identificacion}`} className="btn-suave">Ir a la ficha</Link>
                <button className="btn" onClick={() => cerrar('atender')} disabled={enviando}>
                  {enviando ? 'Guardando…' : 'Marcar como atendida'}
                </button>
                <button className="btn-suave peligro" onClick={() => cerrar('descartar')} disabled={enviando}>
                  Descartar
                </button>
              </div>
            </div>
          )}
          {descartable && !existente && (
            <div className="mini-form">
              <p className="tenue pequeno">
                No hay ningún beneficiario con este documento. Si la respuesta es válida, regístralo:
                al guardarlo con el documento {ins.numero_identificacion || 'de la respuesta'}, esta
                respuesta queda atendida automáticamente. Si no aplica, descártala.
              </p>
              <div className="fila-acciones">
                <Link to="/beneficiarios/nuevo" className="btn-suave">Registrar beneficiario</Link>
                <button className="btn-suave peligro" onClick={() => cerrar('descartar')} disabled={enviando}>
                  {enviando ? 'Descartando…' : 'Descartar respuesta'}
                </button>
              </div>
            </div>
          )}
          {mensaje && <div className="alerta" role="alert">{mensaje}</div>}
        </section>

        <section className="glass seccion respuestas">
          <h2>Respuestas del formulario</h2>
          <dl>
            {Object.entries(ins.datos).map(([pregunta, valor]) => (
              <div key={pregunta}>
                <dt>{pregunta}</dt>
                <dd>{texto(valor)}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </>
  )
}
