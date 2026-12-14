import { useEffect, useState } from 'react'
import { api } from '../api'
import { Dialogo } from './UI'

// Elegir un profesor de la lista. Se usa para:
// - poner o cambiar el preceptor de un beneficiario (solo preceptores activos)
// - indicar que un preceptor del formulario es un profesor ya registrado (todos los activos)
export default function ElegirPreceptor({ titulo, descripcion, soloPreceptores = true, accion = 'Asignar', onElegir, onCerrar }) {
  const [profesores, setProfesores] = useState(null)
  const [doc, setDoc] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    api('/profesores')
      .then((l) => setProfesores(l.filter((p) => p.estado === 'activo' && (!soloPreceptores || p.es_preceptor))))
      .catch((e) => setError(e.message))
  }, [soloPreceptores])

  async function enviar(e) {
    e.preventDefault()
    setError('')
    setEnviando(true)
    try {
      await onElegir(doc)
    } catch (err) {
      setError(err.message)
      setEnviando(false)
    }
  }

  return (
    <Dialogo abierto titulo={titulo} descripcion={descripcion} onCerrar={onCerrar}>
      <form className="dialogo-form" onSubmit={enviar}>
        <label>
          Profesor
          <select value={doc} onChange={(e) => setDoc(e.target.value)} required>
            <option value="">{profesores?.length === 0 ? 'No hay profesores disponibles' : 'Elige un profesor'}</option>
            {profesores?.map((p) => (
              <option key={p.numero_identificacion} value={p.numero_identificacion}>
                {p.nombres} {p.apellidos}{!soloPreceptores && !p.es_preceptor ? ' (quedará como preceptor)' : ''}
              </option>
            ))}
          </select>
        </label>
        {soloPreceptores && profesores?.length === 0 && (
          <p className="tenue pequeno">Marca a un profesor como preceptor en la sección Profesores.</p>
        )}
        {error && <div className="alerta" role="alert">{error}</div>}
        <div className="form-pie">
          <button type="button" className="btn-suave" onClick={onCerrar}>Cancelar</button>
          <button className="btn" disabled={enviando || !doc}>{enviando ? 'Guardando…' : accion}</button>
        </div>
      </form>
    </Dialogo>
  )
}
