import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { Icono } from './Iconos'
import { Dialogo, Vacio } from './UI'
import { horario } from '../util'

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`

// Ventana para matricular desde la ficha: cursos vigentes agrupados por programa,
// primero los del programa al que pertenece el beneficiario
export default function MatricularCursos({ abierto, documento, onCerrar, onCambio }) {
  const [datos, setDatos] = useState(null)
  const [error, setError] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [q, setQ] = useState('')
  const [otros, setOtros] = useState(false)
  const [enviando, setEnviando] = useState(null)

  useEffect(() => {
    if (!abierto) return
    let vigente = true
    setDatos(null)
    setError('')
    setMensaje('')
    setQ('')
    setOtros(false)
    api(`/beneficiarios/${documento}/cursos-disponibles`)
      .then((d) => vigente && setDatos(d))
      .catch((e) => vigente && setError(e.message))
    return () => {
      vigente = false
    }
  }, [abierto, documento])

  async function matricular(curso) {
    setError('')
    setMensaje('')
    setEnviando(curso.id_curso)
    try {
      await api(`/cursos/${curso.id_curso}/matriculas`, {
        method: 'POST',
        body: { numero_identificacion_persona: documento },
      })
      const eraAdmitido = datos.estado === 'admitido'
      setDatos((d) => ({
        ...d,
        estado: 'matriculado',
        programas: d.programas.map((p) => ({
          ...p,
          cursos: p.cursos.map((c) =>
            c.id_curso === curso.id_curso ? { ...c, inscrito: true, matriculados: c.matriculados + 1 } : c,
          ),
        })),
      }))
      setMensaje(`Matriculado en ${curso.nombre}.${eraAdmitido ? ' Su estado pasó a Matriculado.' : ''}`)
      onCambio?.()
    } catch (e) {
      setError(e.message)
    } finally {
      setEnviando(null)
    }
  }

  const texto = q.trim().toLowerCase()
  const coincide = (c) => !texto || `${c.nombre} ${c.profesor}`.toLowerCase().includes(texto)
  const grupos = (datos?.programas ?? [])
    .map((p) => ({ ...p, cursos: p.cursos.filter(coincide) }))
    .filter((p) => p.cursos.length > 0)
  const propios = grupos.filter((p) => p.propio)
  const ajenos = grupos.filter((p) => !p.propio)
  // Sin programa asignado (o buscando) se muestran todos los programas
  const verTodos = !datos?.tiene_programa || otros || texto
  const visibles = verTodos ? grupos : propios
  const puede = ['admitido', 'matriculado'].includes(datos?.estado)
  const totalCursos = (datos?.programas ?? []).reduce((n, p) => n + p.cursos.length, 0)

  return (
    <Dialogo
      abierto={abierto}
      onCerrar={onCerrar}
      ancho={640}
      titulo="Matricular en un curso"
      descripcion="Cursos vigentes por programa. Un admitido pasa a Matriculado al inscribirlo en su primer curso."
    >
      <div className="dialogo-form">
        {!datos && !error && <div className="glass esqueleto" style={{ height: 160 }} />}

        {datos && !puede && (
          <div className="alerta" role="alert">
            Solo se matriculan beneficiarios Admitidos o Matriculados. Primero cambia su estado desde la ficha.
          </div>
        )}

        {datos && totalCursos === 0 && (
          <Vacio icono="book" titulo="No hay cursos vigentes" texto="Crea un curso en la sección Cursos para poder matricularlo."
            accion="Ir a Cursos" a="/cursos" />
        )}

        {datos && totalCursos > 0 && (
          <>
            {!datos.tiene_programa && (
              <p className="aviso-programa">
                <Icono nombre="alert" /> No está inscrito en ningún programa: se muestran los cursos de todos los programas.
              </p>
            )}
            <div className="campo-busqueda">
              <Icono nombre="search" />
              <input placeholder="Filtrar por curso o profesor" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>

            {visibles.length === 0 && <p className="tenue pequeno">Ningún curso coincide con la búsqueda.</p>}

            <div className="grupos-cursos">
              {visibles.map((p) => (
                <section key={p.id_programa} className="grupo-programa">
                  <h3>
                    {p.nombre}
                    {p.propio && <span className="pildora-programa">Su programa</span>}
                    <span className="tenue">{plural(p.cursos.length, 'curso', 'cursos')}</span>
                  </h3>
                  <ul className="filas">
                    {p.cursos.map((c) => (
                      <li key={c.id_curso}>
                        <div className="fila-estatica">
                          <span className="fila-icono"><Icono nombre="book" /></span>
                          <span className="fila-texto">
                            <strong>{c.nombre}</strong>
                            <span>
                              {c.profesor} · {horario(c)} · {plural(c.matriculados, 'matriculado', 'matriculados')}
                            </span>
                          </span>
                          {c.inscrito ? (
                            <span className="badge b-matriculado badge-icono"><Icono nombre="check" /> Inscrito</span>
                          ) : (
                            <button
                              type="button"
                              className="btn"
                              disabled={!puede || enviando !== null}
                              onClick={() => matricular(c)}
                            >
                              {enviando === c.id_curso ? '…' : 'Matricular'}
                            </button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>

            {datos.tiene_programa && !texto && ajenos.length > 0 && (
              <button type="button" className="btn-suave ver-otros" onClick={() => setOtros(!otros)}>
                {otros
                  ? 'Ocultar los cursos de otros programas'
                  : `Ver cursos de otros programas (${ajenos.reduce((n, p) => n + p.cursos.length, 0)})`}
              </button>
            )}
            {datos.tiene_programa && propios.length === 0 && !verTodos && (
              <p className="tenue pequeno">Su programa no tiene cursos vigentes. Revisa los de otros programas.</p>
            )}
          </>
        )}

        {mensaje && <div className="aviso-exito" role="status"><Icono nombre="check" /> {mensaje}</div>}
        {error && <div className="alerta" role="alert">{error}</div>}
        <div className="form-pie">
          <Link to="/cursos" className="btn-suave">Gestionar cursos</Link>
          <button type="button" className="btn" onClick={onCerrar}>Listo</button>
        </div>
      </div>
    </Dialogo>
  )
}
