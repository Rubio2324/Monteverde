import { useState } from 'react'
import { api } from '../api'
import { useCatalogos } from '../catalogos'
import { Dialogo } from './UI'

// "Es el mismo que...": el nombre que llego en el formulario es un colegio que ya existe
export default function AsignarColegio({ pendiente, onCerrar, onGuardado }) {
  const cat = useCatalogos()
  const [id, setId] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function asignar(e) {
    e.preventDefault()
    setError('')
    setEnviando(true)
    try {
      const r = await api('/colegios/pendientes/asignar', {
        method: 'POST',
        body: { nombre: pendiente.nombre, id_institucion: Number(id) },
      })
      onGuardado(r.asignados)
    } catch (err) {
      setError(err.message)
      setEnviando(false)
    }
  }

  return (
    <Dialogo
      abierto
      titulo="Asignar a un colegio existente"
      descripcion={`«${pendiente.nombre}» llegó en el formulario. Elige el colegio del catálogo que corresponde: se asigna a ${pendiente.beneficiarios} ${pendiente.beneficiarios === 1 ? 'beneficiario' : 'beneficiarios'} sin colegio.`}
      onCerrar={onCerrar}
    >
      <form className="dialogo-form" onSubmit={asignar}>
        <label>
          Colegio
          <select value={id} onChange={(e) => setId(e.target.value)} required>
            <option value="">Elige un colegio</option>
            {cat?.instituciones.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
        </label>
        {error && <div className="alerta" role="alert">{error}</div>}
        <div className="form-pie">
          <button type="button" className="btn-suave" onClick={onCerrar}>Cancelar</button>
          <button className="btn" disabled={enviando || !id}>{enviando ? 'Asignando…' : 'Asignar'}</button>
        </div>
      </form>
    </Dialogo>
  )
}
