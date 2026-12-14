import { useState } from 'react'
import { api } from '../api'
import { olvidarCatalogos, useCatalogos } from '../catalogos'
import { Dialogo } from './UI'
import { atributosDocumento, errorDocumento, limpiarDocumento } from '../documentos'

const TIPOS = [['CC', 'Cédula de ciudadanía'], ['CE', 'Cédula de extranjería'], ['PPT', 'Permiso por protección temporal'], ['PA', 'Pasaporte'], ['OTRO', 'Otro']]
const NUEVA = '__nueva'

// Separa "Nombre Nombre Apellido Apellido" (como llega del formulario) en nombres y apellidos
function dividir(completo = '') {
  const p = completo.trim().split(/\s+/).filter(Boolean)
  if (p.length <= 1) return [p[0] ?? '', '']
  if (p.length <= 3) return [p[0], p.slice(1).join(' ')]
  return [p.slice(0, 2).join(' '), p.slice(2).join(' ')]
}

// Crear o editar un profesor. Con `pendiente` (nombre elegido como preceptor en el
// formulario) se crea como preceptor de los beneficiarios que lo eligieron.
export default function EditarProfesor({ profesor, pendiente, onCerrar, onGuardado }) {
  const [nombresP, apellidosP] = dividir(pendiente)
  const cat = useCatalogos()
  const [f, setF] = useState(() => ({
    numero_identificacion: profesor?.numero_identificacion ?? '',
    tipo_identificacion: profesor?.tipo_identificacion ?? 'CC',
    nombres: profesor?.nombres ?? nombresP,
    apellidos: profesor?.apellidos ?? apellidosP,
    correo: profesor?.correo ?? '',
    id_profesion: profesor?.id_profesion ? String(profesor.id_profesion) : '',
    nueva_profesion: '',
    universidad_graduacion: profesor?.universidad_graduacion ?? '',
    grado_profesion: profesor?.grado_profesion ?? '',
    es_preceptor: profesor?.es_preceptor ?? !!pendiente,
    estado: profesor?.estado ?? 'activo',
  }))
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  const poner = (k) => (e) => setF({ ...f, [k]: e.target.value })

  async function guardar(e) {
    e.preventDefault()
    setError('')
    setEnviando(true)
    const nueva = f.id_profesion === NUEVA
    const cuerpo = {
      tipo_identificacion: f.tipo_identificacion,
      nombres: f.nombres.trim(),
      apellidos: f.apellidos.trim(),
      correo: f.correo.trim() || null,
      id_profesion: nueva || !f.id_profesion ? null : Number(f.id_profesion),
      nueva_profesion: nueva ? f.nueva_profesion.trim() || null : null,
      universidad_graduacion: f.universidad_graduacion.trim() || null,
      grado_profesion: f.grado_profesion.trim() || null,
      es_preceptor: f.es_preceptor,
      estado: f.estado,
    }
    try {
      const r = profesor
        ? await api(`/profesores/${profesor.numero_identificacion}`, { method: 'PUT', body: cuerpo })
        : await api('/profesores', {
            method: 'POST',
            body: { ...cuerpo, numero_identificacion: f.numero_identificacion.trim(), asignar_pendiente: pendiente ?? null },
          })
      olvidarCatalogos() // por si se creo una profesion
      onGuardado(r)
    } catch (err) {
      setError(err.message)
      setEnviando(false)
    }
  }

  return (
    <Dialogo
      abierto
      ancho={640}
      titulo={profesor ? 'Editar profesor' : 'Nuevo profesor'}
      descripcion={
        pendiente
          ? `Llegó en el formulario como preceptor «${pendiente}». Al guardarlo queda como preceptor de los beneficiarios que lo eligieron.`
          : profesor ? undefined : 'Si la persona ya está registrada (por ejemplo, como acudiente), se reutiliza su registro.'
      }
      onCerrar={onCerrar}
    >
      <form className="dialogo-form" onSubmit={guardar}>
        <div className="form-rejilla">
          <label>
            Tipo de documento
            <select value={f.tipo_identificacion} onChange={poner('tipo_identificacion')}>
              {TIPOS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
            </select>
          </label>
          <label>
            Número de documento
            <input
              value={f.numero_identificacion}
              onChange={(e) => setF({ ...f, numero_identificacion: limpiarDocumento(f.tipo_identificacion, e.target.value) })}
              {...atributosDocumento(f.tipo_identificacion)}
              required
              disabled={!!profesor}
            />
            {errorDocumento(f.tipo_identificacion, f.numero_identificacion) && (
              <span className="ayuda-campo">{errorDocumento(f.tipo_identificacion, f.numero_identificacion)}</span>
            )}
          </label>
          <label>
            Nombres
            <input value={f.nombres} onChange={poner('nombres')} maxLength={120} required />
          </label>
          <label>
            Apellidos
            <input value={f.apellidos} onChange={poner('apellidos')} maxLength={120} required />
          </label>
          <label className="campo-ancho">
            Correo
            <input type="email" value={f.correo} onChange={poner('correo')} maxLength={150} />
          </label>
          <label className={f.id_profesion === NUEVA ? '' : 'campo-ancho'}>
            Profesión
            <select value={f.id_profesion} onChange={poner('id_profesion')}>
              <option value="">Sin dato</option>
              {cat?.profesiones?.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
              <option value={NUEVA}>+ Nueva profesión…</option>
            </select>
          </label>
          {f.id_profesion === NUEVA && (
            <label>
              Nombre de la profesión
              <input value={f.nueva_profesion} onChange={poner('nueva_profesion')} maxLength={120} required />
            </label>
          )}
          <label>
            Universidad de graduación
            <input value={f.universidad_graduacion} onChange={poner('universidad_graduacion')} maxLength={150} />
          </label>
          <label>
            Grado
            <input value={f.grado_profesion} onChange={poner('grado_profesion')} maxLength={100} placeholder="Licenciatura, especialización…" />
          </label>
          <label>
            Estado
            <select value={f.estado} onChange={poner('estado')}>
              <option value="activo">Activo</option>
              <option value="inactivo">Inactivo</option>
            </select>
          </label>
          <label className="check tarjeta-check campo-ancho">
            <input type="checkbox" checked={f.es_preceptor} onChange={(e) => setF({ ...f, es_preceptor: e.target.checked })} />
            <span>
              <strong>Es preceptor</strong>
              Puede acompañar a beneficiarios como preceptor (aparece en la pregunta del formulario).
            </span>
          </label>
        </div>
        {error && <div className="alerta" role="alert">{error}</div>}
        <div className="form-pie">
          <button type="button" className="btn-suave" onClick={onCerrar}>Cancelar</button>
          <button className="btn" disabled={enviando}>{enviando ? 'Guardando…' : profesor ? 'Guardar cambios' : 'Crear profesor'}</button>
        </div>
      </form>
    </Dialogo>
  )
}
