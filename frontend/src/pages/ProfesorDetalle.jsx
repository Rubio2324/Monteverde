import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api'
import EditarProfesor from '../components/EditarProfesor'
import Estado from '../components/Estado'
import { Icono } from '../components/Iconos'
import { Avatar, Titulo, Vacio } from '../components/UI'
import { fecha, horario } from '../util'

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`

export default function ProfesorDetalle() {
  const { documento } = useParams()
  const navegar = useNavigate()
  const [p, setP] = useState(null)
  const [error, setError] = useState('')
  const [editando, setEditando] = useState(false)
  const [eliminando, setEliminando] = useState(false)

  const cargar = useCallback(async () => {
    try {
      setP(await api(`/profesores/${documento}`))
      setError('')
    } catch (e) {
      setError(e.message)
    }
  }, [documento])

  useEffect(() => {
    cargar()
  }, [cargar])

  async function eliminar() {
    try {
      await api(`/profesores/${documento}`, { method: 'DELETE' })
      navegar('/profesores', { replace: true })
    } catch (e) {
      setError(e.message)
      setEliminando(false)
    }
  }

  if (!p) {
    return (
      <>
        <Link to="/profesores" className="volver">← Profesores</Link>
        {error ? <div className="alerta" role="alert">{error}</div> : <div className="glass esqueleto" style={{ height: 180 }} />}
      </>
    )
  }

  const vigentes = p.cursos.filter((c) => c.vigente)
  const anteriores = p.cursos.filter((c) => !c.vigente)
  const actuales = p.preceptuados.filter((x) => !x.fecha_fin)
  const pasados = p.preceptuados.filter((x) => x.fecha_fin)
  const eliminable = p.cursos.length === 0 && p.preceptuados.length === 0

  const filaCurso = (c) => (
    <li key={c.id_curso}>
      <Link to={`/cursos/${c.id_curso}`}>
        <span className="fila-icono"><Icono nombre="book" /></span>
        <span className="fila-texto">
          <strong>{c.nombre}</strong>
          <span>{c.programa} · {horario(c)} · {plural(c.matriculados, 'matriculado', 'matriculados')}</span>
        </span>
        <span className={`badge ${c.vigente ? 'b-matriculado' : 'b-sin'}`}>{c.vigente ? 'Vigente' : `Terminó ${fecha(c.fecha_fin)}`}</span>
      </Link>
    </li>
  )

  return (
    <>
      <Link to="/profesores" className="volver">← Profesores</Link>

      <section className="glass ficha-heroe aparecer">
        <div className="heroe-identidad">
          <Avatar nombres={p.nombres} apellidos={p.apellidos} grande />
          <div>
            <div className="heroe-titulo">
              <Titulo>{p.nombres} {p.apellidos}</Titulo>
              <span className={`badge ${p.estado === 'activo' ? 'b-matriculado' : 'b-retirado'}`}>{p.estado === 'activo' ? 'Activo' : 'Inactivo'}</span>
              {p.es_preceptor && <span className="badge b-egresado">Preceptor</span>}
            </div>
            <p className="tenue">{p.tipo_identificacion} {p.numero_identificacion}{p.correo ? ` · ${p.correo}` : ''}</p>
          </div>
        </div>
        <div className="acciones">
          <button className="btn-suave" onClick={() => setEditando(true)}><Icono nombre="lapiz" /> Editar profesor</button>
          {eliminable && (
            eliminando ? (
              <>
                <span className="tenue pequeno">¿Eliminar este profesor?</span>
                <button className="btn-suave peligro" onClick={eliminar}>Sí, eliminar</button>
                <button className="btn-suave" onClick={() => setEliminando(false)}>No</button>
              </>
            ) : (
              <button className="btn-suave peligro" onClick={() => setEliminando(true)}>Eliminar</button>
            )
          )}
        </div>
        <ul className="heroe-datos">
          <li><span>Profesión</span><strong>{p.profesion || '—'}</strong></li>
          <li><span>Grado</span><strong>{p.grado_profesion || '—'}</strong></li>
          <li><span>Universidad</span><strong>{p.universidad_graduacion || '—'}</strong></li>
          <li><span>Programas</span><strong>{p.programas.join(', ') || '—'}</strong></li>
          <li><span>Cursos vigentes</span><strong>{vigentes.length}</strong></li>
          {p.es_preceptor && <li><span>Acompaña</span><strong>{actuales.length}</strong></li>}
        </ul>
      </section>

      {error && <div className="alerta" role="alert">{error}</div>}

      <div className="colegio-rejilla">
        <section className="glass seccion">
          <div className="seccion-titulo">
            <div>
              <h2>Cursos</h2>
              <p className="tenue pequeno">{plural(vigentes.length, 'curso vigente', 'cursos vigentes')}{anteriores.length ? ` · ${anteriores.length} terminados` : ''}</p>
            </div>
            {p.estado === 'activo' && (
              <Link to="/cursos/nuevo" className="btn-suave"><Icono nombre="plus" /> Nuevo curso</Link>
            )}
          </div>
          {p.cursos.length === 0 ? (
            <Vacio icono="book" titulo="Sin cursos" texto="Asígnale un curso al crearlo o editarlo en la sección Cursos." />
          ) : (
            <ul className="filas">
              {vigentes.map(filaCurso)}
              {anteriores.map(filaCurso)}
            </ul>
          )}
        </section>

        <section className="glass seccion">
          <div className="seccion-titulo">
            <div>
              <h2>Beneficiarios que acompaña</h2>
              <p className="tenue pequeno">
                {p.es_preceptor ? 'Como preceptor; se asigna desde el formulario de inscripción.' : 'No es preceptor. Puedes activarlo al editar el profesor.'}
              </p>
            </div>
          </div>
          {p.preceptuados.length === 0 ? (
            <Vacio icono="users" titulo="Ningún beneficiario" texto={p.es_preceptor ? 'Aún no acompaña a ningún beneficiario.' : 'Solo los preceptores acompañan beneficiarios.'} />
          ) : (
            <ul className="filas">
              {[...actuales, ...pasados].map((x) => (
                <li key={`${x.numero_identificacion}-${x.fecha_inicio}`}>
                  <Link to={`/beneficiarios/${x.numero_identificacion}`}>
                    <Avatar nombres={x.nombres} apellidos={x.apellidos} />
                    <span className="fila-texto">
                      <strong>{x.nombres} {x.apellidos}</strong>
                      <span>Desde {fecha(x.fecha_inicio)}{x.fecha_fin ? ` hasta ${fecha(x.fecha_fin)}` : ''}</span>
                    </span>
                    <Estado valor={x.estado} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {editando && (
        <EditarProfesor
          profesor={p}
          onCerrar={() => setEditando(false)}
          onGuardado={(nuevo) => {
            setEditando(false)
            setP(nuevo)
          }}
        />
      )}
    </>
  )
}
