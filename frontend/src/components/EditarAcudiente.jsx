import { useState } from 'react'
import { api } from '../api'
import { soloTelefono } from '../util'
import { atributosDocumento, errorDocumento, limpiarDocumento } from '../documentos'
import { TIPOS_ACUDIENTE, VINCULOS } from './acudientesDatos'
import { Avatar, Dialogo } from './UI'

// Ventana para editar un acudiente: sus datos, la correccion del documento y el
// parentesco con cada beneficiario. Se usa en la vista de Acudientes y en la ficha.
// `a` trae { numero_identificacion, tipo_identificacion, nombres, apellidos,
// telefono, correo, ocupacion, hijos: [{ numero_identificacion, nombres, apellidos, vinculo }] }
const aTexto = (v) => v ?? ''
const vacioANulo = (v) => (v.trim() === '' ? null : v.trim())

// Edita los datos del acudiente y su parentesco con cada beneficiario
export default function EditarAcudiente({ a, onCerrar, onGuardado }) {
  const [f, setF] = useState(() => ({
    numero_identificacion: a.numero_identificacion,
    tipo_identificacion: a.tipo_identificacion,
    nombres: a.nombres,
    apellidos: a.apellidos,
    telefono: aTexto(a.telefono),
    correo: aTexto(a.correo),
    ocupacion: aTexto(a.ocupacion),
  }))
  const [vinculos, setVinculos] = useState(() =>
    Object.fromEntries(a.hijos.map((h) => [h.numero_identificacion, h.vinculo])),
  )
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  const poner = (k) => (e) => setF({ ...f, [k]: e.target.value })

  async function guardar(e) {
    e.preventDefault()
    setError('')
    setEnviando(true)
    let doc = a.numero_identificacion
    try {
      const nuevoDoc = f.numero_identificacion.trim()
      if (nuevoDoc !== a.numero_identificacion) {
        // Documento mal digitado: se corrige en todos sus registros antes de lo demas
        await api(`/acudientes/${a.numero_identificacion}/documento`, {
          method: 'PATCH',
          // Con el tipo: el numero nuevo se valida segun el tipo con el que queda
          body: { numero_identificacion: nuevoDoc, tipo_identificacion: f.tipo_identificacion },
        })
        doc = nuevoDoc
      }
      const datos = {
        tipo_identificacion: f.tipo_identificacion,
        nombres: f.nombres.trim(),
        apellidos: f.apellidos.trim(),
        telefono: vacioANulo(f.telefono),
        correo: vacioANulo(f.correo),
        ocupacion: vacioANulo(f.ocupacion),
      }
      // Solo se envia lo que cambio
      const cambios = Object.fromEntries(
        Object.entries(datos).filter(([k, v]) => (a[k] ?? null) !== v),
      )
      if (Object.keys(cambios).length) {
        await api(`/acudientes/${doc}`, { method: 'PATCH', body: cambios })
      }
      for (const h of a.hijos) {
        const nuevo = vinculos[h.numero_identificacion]
        if (nuevo !== h.vinculo) {
          await api(`/acudientes/${doc}/beneficiarios/${h.numero_identificacion}`, {
            method: 'PATCH',
            body: { vinculo: nuevo },
          })
        }
      }
      await onGuardado()
      onCerrar()
    } catch (err) {
      setError(err.message)
      setEnviando(false)
      if (doc !== a.numero_identificacion) await onGuardado() // el documento ya quedo corregido
    }
  }

  const cambiaDoc = f.numero_identificacion.trim() !== a.numero_identificacion

  return (
    <Dialogo
      abierto
      titulo="Editar acudiente"
      descripcion={`${a.tipo_identificacion} ${a.numero_identificacion}`}
      onCerrar={onCerrar}
    >
      <form className="dialogo-form" onSubmit={guardar}>
        <div className="form-rejilla">
          <label>
            Tipo de documento
            <select value={f.tipo_identificacion} onChange={poner('tipo_identificacion')}>
              {TIPOS_ACUDIENTE.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </label>
          <label>
            Número de documento
            <input
              value={f.numero_identificacion}
              onChange={(e) => setF({ ...f, numero_identificacion: limpiarDocumento(f.tipo_identificacion, e.target.value) })}
              {...atributosDocumento(f.tipo_identificacion)}
              required
            />
            {errorDocumento(f.tipo_identificacion, f.numero_identificacion) && (
              <span className="ayuda-campo">{errorDocumento(f.tipo_identificacion, f.numero_identificacion)}</span>
            )}
            {cambiaDoc && (
              <span className="ayuda-campo">Se corregirá en todos sus registros y vínculos.</span>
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
          <label className="campo-ancho">
            Ocupación
            <input value={f.ocupacion} onChange={poner('ocupacion')} maxLength={120} />
          </label>
        </div>

        {a.hijos.length > 0 && (
          <div className="parentescos">
            <span className="acudiente-hijos-titulo">Parentesco con cada beneficiario</span>
            {a.hijos.map((h) => {
              const actual = vinculos[h.numero_identificacion]
              const opciones = VINCULOS.includes(actual) ? VINCULOS : [actual, ...VINCULOS]
              return (
                <label key={h.numero_identificacion} className="parentesco-fila">
                  <span className="celda-persona">
                    <Avatar nombres={h.nombres} apellidos={h.apellidos} />
                    <span>{h.nombres} {h.apellidos}</span>
                  </span>
                  <select
                    value={actual}
                    onChange={(e) => setVinculos({ ...vinculos, [h.numero_identificacion]: e.target.value })}
                    aria-label={`Parentesco con ${h.nombres} ${h.apellidos}`}
                  >
                    {opciones.map((v) => <option key={v} value={v}>{v}</option>)}
                  </select>
                </label>
              )
            })}
          </div>
        )}

        {error && <div className="alerta" role="alert">{error}</div>}
        <div className="form-pie">
          <button type="button" className="btn-suave" onClick={onCerrar}>Cancelar</button>
          <button className="btn" disabled={enviando}>{enviando ? 'Guardando…' : 'Guardar cambios'}</button>
        </div>
      </form>
    </Dialogo>
  )
}
