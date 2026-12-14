import { useEffect, useState } from 'react'
import { api } from '../api'
import { TIPOS_ACUDIENTE, VINCULOS } from './acudientesDatos'
import EditarAcudiente from './EditarAcudiente'
import { Icono } from './Iconos'
import { soloTelefono } from '../util'
import { Avatar, Dialogo, Vacio } from './UI'
import { Link } from 'react-router-dom'

const VACIO = {
  numero_identificacion: '',
  tipo_identificacion: 'CC',
  nombres: '',
  apellidos: '',
  vinculo: 'Madre',
  telefono: '',
  correo: '',
  ocupacion: '',
}

export default function Acudientes({ documento, beneficiario, lista, onCambio, menor, abrirVincular, onVincularAbierto }) {
  const [abierto, setAbierto] = useState(false)
  const [editando, setEditando] = useState(null)

  // Los botones "Vincular acudiente" de los avisos llegan con ?vincular=1: abre la ventana
  useEffect(() => {
    if (!abrirVincular) return
    setAbierto(true)
    onVincularAbierto?.()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abrirVincular])
  const [f, setF] = useState(VACIO)
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [quitar, setQuitar] = useState(null)

  const poner = (k) => (e) => setF({ ...f, [k]: e.target.value })

  async function vincular(e) {
    e.preventDefault()
    setError('')
    setEnviando(true)
    try {
      await api(`/beneficiarios/${documento}/acudientes`, {
        method: 'POST',
        body: {
          ...f,
          numero_identificacion: f.numero_identificacion.trim(),
          nombres: f.nombres.trim(),
          apellidos: f.apellidos.trim(),
          telefono: f.telefono.trim() || null,
          correo: f.correo.trim() || null,
          ocupacion: f.ocupacion.trim() || null,
        },
      })
      setF(VACIO)
      setAbierto(false)
      await onCambio()
    } catch (err) {
      setError(err.message)
    } finally {
      setEnviando(false)
    }
  }

  async function desvincular(id) {
    setError('')
    try {
      await api(`/beneficiarios/${documento}/acudientes/${id}`, { method: 'DELETE' })
      setQuitar(null)
      await onCambio()
    } catch (err) {
      setError(err.message)
      setQuitar(null)
    }
  }

  return (
    <section className="glass seccion">
      <div className="seccion-titulo">
        <div>
          <h2>Acudientes</h2>
          <p className="tenue pequeno">
            {menor ? 'Obligatorio: es menor de edad.' : 'Personas responsables o de contacto.'}
          </p>
        </div>
        <button type="button" className="btn-suave" onClick={() => setAbierto(true)}>
          <Icono nombre="userPlus" /> Vincular acudiente
        </button>
      </div>

      {lista.length === 0 ? (
        <Vacio
          icono="users"
          titulo="Sin acudientes vinculados"
          texto={menor ? 'Un menor de edad necesita al menos un acudiente para poder ser admitido.' : 'Puedes vincular un familiar o tutor.'}
          accion="Vincular el primero"
          onAccion={() => setAbierto(true)}
        />
      ) : (
        <ul className="tarjetas-persona">
          {lista.map((a) => (
            <li key={a.numero_identificacion}>
              <div className="persona-cab">
                <Avatar nombres={a.nombres} apellidos={a.apellidos} />
                <div>
                  <Link to={`/acudientes?q=${a.numero_identificacion}`} className="persona-enlace" title="Ver todos los beneficiarios a su cargo">
                    {a.nombres} {a.apellidos}
                  </Link>
                  <span className="badge b-sin">{a.vinculo}</span>
                </div>
              </div>
              <dl className="persona-datos">
                <div><dt>Documento</dt><dd>{a.tipo_identificacion} {a.numero_identificacion}</dd></div>
                <div><dt>Teléfono</dt><dd>{a.telefono || '—'}</dd></div>
                <div><dt>Correo</dt><dd>{a.correo || '—'}</dd></div>
              </dl>
              <div className="fila-acciones">
                {quitar === a.numero_identificacion ? (
                  <>
                    <span className="tenue pequeno">¿Desvincular?</span>
                    <button type="button" className="btn-suave peligro" onClick={() => desvincular(a.numero_identificacion)}>Sí, quitar</button>
                    <button type="button" className="btn-suave" onClick={() => setQuitar(null)}>No</button>
                  </>
                ) : (
                  <>
                    <button type="button" className="btn-suave" onClick={() => setEditando(a)}>
                      <Icono nombre="lapiz" /> Editar
                    </button>
                    <button type="button" className="btn-suave" onClick={() => setQuitar(a.numero_identificacion)}>Quitar</button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {error && !abierto && <div className="alerta" role="alert">{error}</div>}

      {editando && (
        <EditarAcudiente
          // En la ficha solo se edita el parentesco con este beneficiario
          a={{
            ...editando,
            hijos: [{
              numero_identificacion: documento,
              nombres: beneficiario?.nombres ?? '',
              apellidos: beneficiario?.apellidos ?? '',
              vinculo: editando.vinculo,
            }],
          }}
          onCerrar={() => setEditando(null)}
          onGuardado={onCambio}
        />
      )}

      <Dialogo
        abierto={abierto}
        titulo="Vincular acudiente"
        descripcion="Si el documento ya existe como acudiente (por ejemplo, de un hermano), se reutiliza."
        onCerrar={() => { setAbierto(false); setError('') }}
      >
        <form className="dialogo-form" onSubmit={vincular}>
          <div className="form-rejilla">
            <label>
              Parentesco
              <select value={f.vinculo} onChange={poner('vinculo')}>
                {VINCULOS.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
            </label>
            <label>
              Tipo de documento
              <select value={f.tipo_identificacion} onChange={poner('tipo_identificacion')}>
                {TIPOS_ACUDIENTE.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </label>
            <label className="campo-ancho">
              Número de documento
              <input value={f.numero_identificacion} onChange={poner('numero_identificacion')} inputMode="numeric" pattern="\d{5,15}" title="Entre 5 y 15 dígitos" required />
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
          {error && <div className="alerta" role="alert">{error}</div>}
          <div className="form-pie">
            <button type="button" className="btn-suave" onClick={() => setAbierto(false)}>Cancelar</button>
            <button className="btn" disabled={enviando}>{enviando ? 'Vinculando…' : 'Vincular acudiente'}</button>
          </div>
        </form>
      </Dialogo>
    </section>
  )
}
