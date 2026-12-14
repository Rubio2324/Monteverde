import { useEffect, useState } from 'react'
import { api } from '../api'
import { horario } from '../util'
import { Icono } from './Iconos'
import { Dialogo, Vacio } from './UI'

const NOMBRE_ESTADO = { en_curso: 'En curso', por_iniciar: 'Por iniciar', sin_fechas: 'Sin fechas' }
const sinTildes = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

// Asignar a este profesor un curso que ya existe. Cada curso tiene un solo profesor
// (curso.numero_identificacion_profesor), asi que el curso pasa del profesor actual a este.
export default function AsignarCursoProfesor({ profesor, onCerrar, onCambio }) {
  const [cursos, setCursos] = useState(null)
  const [q, setQ] = useState('')
  const [confirmar, setConfirmar] = useState(null)
  const [enviando, setEnviando] = useState(null)
  const [mensaje, setMensaje] = useState('')
  const [error, setError] = useState('')
  const nombre = `${profesor.nombres} ${profesor.apellidos}`

  useEffect(() => {
    api('/resumen/cursos')
      // Los terminados no se reasignan
      .then((d) => setCursos(d.cursos.filter((c) => c.estado !== 'finalizado')))
      .catch((e) => setError(e.message))
  }, [])

  async function asignar(c) {
    setError('')
    setMensaje('')
    setEnviando(c.id_curso)
    try {
      await api(`/cursos/${c.id_curso}`, {
        method: 'PATCH',
        body: { numero_identificacion_profesor: profesor.numero_identificacion },
      })
      setCursos((lista) =>
        lista.map((x) => (x.id_curso === c.id_curso ? { ...x, numero_identificacion_profesor: profesor.numero_identificacion, profesor: nombre } : x)),
      )
      setMensaje(`${c.nombre} ahora lo da ${nombre}.`)
      setConfirmar(null)
      onCambio()
    } catch (e) {
      setError(e.message)
    } finally {
      setEnviando(null)
    }
  }

  const texto = sinTildes(q.trim())
  const visibles = (cursos ?? []).filter((c) => !texto || sinTildes(`${c.nombre} ${c.programa} ${c.profesor}`).includes(texto))
  const programas = [...new Set(visibles.map((c) => c.programa))].sort()

  return (
    <Dialogo
      abierto
      ancho={660}
      titulo="Asignar un curso"
      descripcion={`Cursos en curso o por iniciar. Cada curso tiene un solo profesor: si otro lo da, pasa a ${nombre}.`}
      onCerrar={onCerrar}
    >
      <div className="dialogo-form">
        {profesor.estado !== 'activo' && (
          <div className="alerta" role="alert">El profesor está inactivo: actívalo antes de asignarle cursos.</div>
        )}
        <div className="campo-busqueda">
          <Icono nombre="search" />
          <input placeholder="Filtrar por curso, programa o profesor" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>

        {!cursos && !error && <div className="glass esqueleto" style={{ height: 140 }} />}
        {cursos && visibles.length === 0 && (
          <Vacio icono="book" titulo="No hay cursos para asignar" texto="Crea uno en la sección Cursos." accion="Ir a Cursos" a="/cursos" />
        )}

        <div className="grupos-cursos">
          {programas.map((programa) => (
            <section key={programa} className="grupo-programa">
              <h3>{programa}</h3>
              <ul className="filas">
                {visibles.filter((c) => c.programa === programa).map((c) => {
                  const suyo = c.numero_identificacion_profesor === profesor.numero_identificacion
                  return (
                    <li key={c.id_curso}>
                      <div className="fila-estatica">
                        <span className="fila-icono"><Icono nombre="book" /></span>
                        <span className="fila-texto">
                          <strong>{c.nombre}</strong>
                          <span>{NOMBRE_ESTADO[c.estado]} · {horario(c)} · {suyo ? 'Ya lo da este profesor' : `Lo da ${c.profesor}`}</span>
                        </span>
                        {suyo ? (
                          <span className="badge b-matriculado badge-icono"><Icono nombre="check" /> Asignado</span>
                        ) : confirmar === c.id_curso ? (
                          <span className="confirmar-asignar">
                            <button className="btn" disabled={enviando !== null} onClick={() => asignar(c)}>
                              {enviando === c.id_curso ? '…' : 'Sí, pasarlo'}
                            </button>
                            <button className="btn-suave" onClick={() => setConfirmar(null)}>No</button>
                          </span>
                        ) : (
                          <button
                            className="btn-suave"
                            disabled={profesor.estado !== 'activo' || enviando !== null}
                            onClick={() => setConfirmar(c.id_curso)}
                            title={`Quitárselo a ${c.profesor} y asignárselo a ${nombre}`}
                          >
                            Asignar
                          </button>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </div>

        {mensaje && <div className="aviso-exito" role="status"><Icono nombre="check" /> {mensaje}</div>}
        {error && <div className="alerta" role="alert">{error}</div>}
        <div className="form-pie">
          <button type="button" className="btn" onClick={onCerrar}>Listo</button>
        </div>
      </div>
    </Dialogo>
  )
}
