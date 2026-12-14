import { useEffect, useState } from 'react'
import { api } from '../api'
import { TIPOS_ACUDIENTE, VINCULOS } from './acudientesDatos'
import EditarAcudiente from './EditarAcudiente'
import { Icono } from './Iconos'
import { soloTelefono } from '../util'
import { atributosDocumento, errorDocumento, limpiarDocumento } from '../documentos'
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

  const [f, setF] = useState(VACIO)
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [quitar, setQuitar] = useState(null)
  // Acudientes que vinieron en el formulario y no se pudieron vincular al importar
  const [delFormulario, setDelFormulario] = useState(null)
  const [problemas, setProblemas] = useState([])

  useEffect(() => {
    let vigente = true
    api(`/beneficiarios/${documento}/acudientes-inscripcion`)
      .then((d) => vigente && setDelFormulario(d))
      .catch(() => vigente && setDelFormulario({ id_inscripcion: null, acudientes: [] }))
    return () => {
      vigente = false
    }
  }, [documento, lista.length])

  function revisarDelFormulario(a) {
    setF({
      ...VACIO,
      vinculo: a.vinculo || 'Madre',
      tipo_identificacion: TIPOS_ACUDIENTE.includes(a.tipo_identificacion) ? a.tipo_identificacion : 'CC',
      numero_identificacion: a.numero_identificacion,
      nombres: a.nombres,
      apellidos: a.apellidos,
      telefono: a.telefono,
      correo: a.correo,
      ocupacion: a.ocupacion,
    })
    setProblemas(a.problemas)
    setError('')
    setAbierto(true)
  }

  function abrirVacio() {
    setF(VACIO)
    setProblemas([])
    setAbierto(true)
  }

  // Los botones "Vincular acudiente" de los avisos llegan con ?vincular=1: abre la ventana,
  // precargada con el acudiente del formulario si vino uno sin vincular
  useEffect(() => {
    if (!abrirVincular || delFormulario === null) return
    if (delFormulario.acudientes.length) revisarDelFormulario(delFormulario.acudientes[0])
    else abrirVacio()
    onVincularAbierto?.()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abrirVincular, delFormulario])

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
      setProblemas([])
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
        <button type="button" className="btn-suave" onClick={abrirVacio}>
          <Icono nombre="userPlus" /> Vincular acudiente
        </button>
      </div>

      {delFormulario?.acudientes.length > 0 && (
        <div className="del-formulario">
          <span className="dato-titulo">
            <Icono nombre="inbox" /> Vinieron en el formulario y no se pudieron vincular
            {delFormulario.id_inscripcion && (
              <Link to={`/inscripciones/${delFormulario.id_inscripcion}`}> · inscripción #{delFormulario.id_inscripcion}</Link>
            )}
          </span>
          <ul className="filas">
            {delFormulario.acudientes.map((a, i) => (
              <li key={i}>
                <div className="fila-estatica">
                  <Avatar nombres={a.nombres || '?'} apellidos={a.apellidos} />
                  <span className="fila-texto">
                    <strong>{a.nombres} {a.apellidos} {a.vinculo && <span className="tenue">· {a.vinculo}</span>}</strong>
                    <span className="problemas-acudiente">
                      {a.problemas.length ? a.problemas.join(' · ') : 'Sin problemas en los datos'}
                    </span>
                  </span>
                  <button type="button" className="btn" onClick={() => revisarDelFormulario(a)}>Revisar y vincular</button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {lista.length === 0 ? (
        <Vacio
          icono="users"
          titulo="Sin acudientes vinculados"
          texto={menor ? 'Un menor de edad necesita al menos un acudiente para poder ser admitido.' : 'Puedes vincular un familiar o tutor.'}
          accion="Vincular el primero"
          onAccion={abrirVacio}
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
          {problemas.length > 0 && (
            <div className="aviso-programa problemas-dialogo">
              <Icono nombre="alert" />
              <span>Datos del formulario precargados. Corrige antes de vincular: {problemas.join(' · ')}.</span>
            </div>
          )}
          <div className="form-rejilla">
            <label>
              Parentesco
              <select value={f.vinculo} onChange={poner('vinculo')}>
                {(VINCULOS.includes(f.vinculo) ? VINCULOS : [f.vinculo, ...VINCULOS]).map((v) => <option key={v} value={v}>{v}</option>)}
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
              <input
                value={f.numero_identificacion}
                onChange={(e) => setF({ ...f, numero_identificacion: limpiarDocumento(f.tipo_identificacion, e.target.value) })}
                {...atributosDocumento(f.tipo_identificacion)}
                required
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
