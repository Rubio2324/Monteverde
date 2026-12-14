import { useState } from 'react'
import { api } from '../api'
import { soloTelefono } from '../util'
import { Dialogo } from './UI'

// Contacto de un colegio (rector, orientador, coordinador...)
export default function EditarContacto({ idColegio, contacto, onCerrar, onGuardado }) {
  const [f, setF] = useState(() => ({
    nombre: contacto?.nombre ?? '',
    cargo: contacto?.cargo ?? '',
    telefono: contacto?.telefono ?? '',
    correo: contacto?.correo ?? '',
  }))
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  const poner = (k) => (e) => setF({ ...f, [k]: e.target.value })

  async function guardar(e) {
    e.preventDefault()
    setError('')
    setEnviando(true)
    const cuerpo = {
      nombre: f.nombre.trim(),
      cargo: f.cargo.trim() || null,
      telefono: f.telefono.trim() || null,
      correo: f.correo.trim() || null,
    }
    try {
      const ruta = `/colegios/${idColegio}/contactos${contacto ? `/${contacto.id_contacto}` : ''}`
      await api(ruta, { method: contacto ? 'PUT' : 'POST', body: cuerpo })
      onGuardado()
    } catch (err) {
      setError(err.message)
      setEnviando(false)
    }
  }

  return (
    <Dialogo abierto titulo={contacto ? 'Editar contacto' : 'Nuevo contacto'} onCerrar={onCerrar}>
      <form className="dialogo-form" onSubmit={guardar}>
        <div className="form-rejilla">
          <label>
            Nombre
            <input value={f.nombre} onChange={poner('nombre')} maxLength={150} required />
          </label>
          <label>
            Cargo
            <input value={f.cargo} onChange={poner('cargo')} maxLength={100} placeholder="Rector, orientadora…" />
          </label>
          <label>
            Teléfono
            <input
              value={f.telefono}
              onChange={(e) => setF({ ...f, telefono: soloTelefono(e.target.value) })}
              inputMode="tel"
              pattern="\+?\d{7,15}"
              title="Solo números, entre 7 y 15 dígitos"
            />
          </label>
          <label>
            Correo
            <input type="email" value={f.correo} onChange={poner('correo')} maxLength={150} />
          </label>
        </div>
        {error && <div className="alerta" role="alert">{error}</div>}
        <div className="form-pie">
          <button type="button" className="btn-suave" onClick={onCerrar}>Cancelar</button>
          <button className="btn" disabled={enviando}>{enviando ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </form>
    </Dialogo>
  )
}
