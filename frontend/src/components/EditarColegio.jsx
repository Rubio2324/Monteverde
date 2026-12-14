import { useState } from 'react'
import { api } from '../api'
import { olvidarCatalogos, useCatalogos } from '../catalogos'
import { Dialogo } from './UI'

const NUEVA = '__nueva'

// Crear o editar un colegio. Con `pendiente` (nombre que llego en el formulario)
// los beneficiarios que lo escribieron quedan asignados al colegio nuevo.
export default function EditarColegio({ colegio, pendiente, onCerrar, onGuardado }) {
  const cat = useCatalogos()
  const [f, setF] = useState(() => ({
    nombre: colegio?.nombre ?? pendiente ?? '',
    direccion: colegio?.direccion ?? '',
    localidad: colegio?.localidad ?? '',
    barrio: colegio?.barrio ?? '',
    id_asociacion: colegio?.id_asociacion ? String(colegio.id_asociacion) : '',
    nueva_asociacion: '',
  }))
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  const poner = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const sugerencias = (cat?.barrios ?? []).filter((b) => b.localidad === f.localidad)

  async function guardar(e) {
    e.preventDefault()
    setError('')
    setEnviando(true)
    const nueva = f.id_asociacion === NUEVA
    const cuerpo = {
      nombre: f.nombre.trim(),
      direccion: f.direccion.trim() || null,
      localidad: f.localidad || null,
      barrio: f.barrio.trim() || null,
      id_asociacion: nueva || !f.id_asociacion ? null : Number(f.id_asociacion),
      nueva_asociacion: nueva ? f.nueva_asociacion.trim() || null : null,
    }
    try {
      const r = colegio
        ? await api(`/colegios/${colegio.id_institucion}`, { method: 'PUT', body: cuerpo })
        : await api('/colegios', { method: 'POST', body: { ...cuerpo, asignar_pendiente: pendiente ?? null } })
      olvidarCatalogos() // nombre, barrio o asociacion nuevos
      onGuardado(r, { renombrado: !!colegio && colegio.nombre !== r.nombre })
    } catch (err) {
      setError(err.message)
      setEnviando(false)
    }
  }

  return (
    <Dialogo
      abierto
      ancho={620}
      titulo={colegio ? 'Editar colegio' : 'Nuevo colegio'}
      descripcion={
        pendiente
          ? `Llegó en el formulario como «${pendiente}». Al guardarlo, los beneficiarios que lo escribieron quedan con este colegio.`
          : 'El nombre debe ser el mismo que aparece como opción en el formulario de Google.'
      }
      onCerrar={onCerrar}
    >
      <form className="dialogo-form" onSubmit={guardar}>
        <div className="form-rejilla">
          <label className="campo-ancho">
            Nombre
            <input value={f.nombre} onChange={poner('nombre')} maxLength={150} required />
          </label>
          <label className="campo-ancho">
            Dirección
            <input value={f.direccion} onChange={poner('direccion')} maxLength={200} />
          </label>
          <label>
            Localidad
            <select value={f.localidad} onChange={poner('localidad')}>
              <option value="">Sin dato</option>
              {cat?.localidades.map((l) => <option key={l.id} value={l.id}>{l.nombre}</option>)}
            </select>
          </label>
          <label>
            Barrio
            <input
              value={f.barrio}
              onChange={poner('barrio')}
              maxLength={120}
              list="barrios-colegio"
              disabled={!f.localidad}
              placeholder={f.localidad ? 'Escribe o elige' : 'Primero la localidad'}
            />
            <datalist id="barrios-colegio">
              {sugerencias.map((b) => <option key={b.id} value={b.nombre} />)}
            </datalist>
          </label>
          <label className={f.id_asociacion === NUEVA ? '' : 'campo-ancho'}>
            Asociación o red
            <select value={f.id_asociacion} onChange={poner('id_asociacion')}>
              <option value="">Ninguna</option>
              {cat?.asociaciones?.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
              <option value={NUEVA}>+ Nueva asociación…</option>
            </select>
          </label>
          {f.id_asociacion === NUEVA && (
            <label>
              Nombre de la asociación
              <input value={f.nueva_asociacion} onChange={poner('nueva_asociacion')} maxLength={150} required />
            </label>
          )}
        </div>
        {error && <div className="alerta" role="alert">{error}</div>}
        <div className="form-pie">
          <button type="button" className="btn-suave" onClick={onCerrar}>Cancelar</button>
          <button className="btn" disabled={enviando}>{enviando ? 'Guardando…' : colegio ? 'Guardar cambios' : 'Crear colegio'}</button>
        </div>
      </form>
    </Dialogo>
  )
}
