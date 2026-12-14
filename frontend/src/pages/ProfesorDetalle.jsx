import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api'
import AsignarCursoProfesor from '../components/AsignarCursoProfesor'
import AsignarPreceptuado from '../components/AsignarPreceptuado'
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
  const [asignando, setAsignando] = useState(false)
  const [acompanar, setAcompanar] = useState(false)
  const [terminar, setTerminar] = useState(null)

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

  async function terminarAcompanamiento(documentoPersona) {
    try {
      await api(`/profesores/${documento}/preceptuados/${documentoPersona}`, { method: 'DELETE' })
      setTerminar(null)
      cargar()
    } catch (e) {
      setError(e.message)
    }
  }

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
          <li><span>Programas</span><strong title="Salen de los cursos vigentes que da">{p.programas.join(', ') || 'Sin cursos vigentes'}</strong></li>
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
              <span className="acciones-seccion">
                <button className="btn" onClick={() => setAsignando(true)}><Icono nombre="book" /> Asignar curso</button>
                <Link to={`/cursos/nuevo?profesor=${p.numero_identificacion}`} className="btn-suave"><Icono nombre="plus" /> Nuevo curso</Link>
              </span>
            )}
          </div>
          {p.cursos.length === 0 ? (
            <Vacio
              icono="book"
              titulo="Sin cursos"
              texto={p.estado === 'activo' ? 'Asígnale un curso que ya exista o crea uno nuevo.' : 'Está inactivo: actívalo para asignarle cursos.'}
              accion={p.estado === 'activo' ? 'Asignar curso' : undefined}
              onAccion={p.estado === 'activo' ? () => setAsignando(true) : undefined}
            />
          ) : (
            <ul className="filas">
              {vigentes.map(filaCurso)}
              {anteriores.map(filaCurso)}
            </ul>
          )}
        </section>

        {/* Solo los preceptores acompañan beneficiarios (o si dejó de serlo, se ve su historial) */}
        {(p.es_preceptor || p.preceptuados.length > 0) && (
        <section className="glass seccion">
          <div className="seccion-titulo">
            <div>
              <h2>Beneficiarios a cargo</h2>
              <p className="tenue pequeno">
                {p.es_preceptor
                  ? `Como preceptor: ${plural(actuales.length, 'beneficiario', 'beneficiarios')} hoy.`
                  : 'Ya no es preceptor; este es su historial.'}
              </p>
            </div>
            {p.es_preceptor && p.estado === 'activo' && (
              <button className="btn-suave" onClick={() => setAcompanar(true)}><Icono nombre="userPlus" /> Asignar beneficiario</button>
            )}
          </div>
          {p.preceptuados.length === 0 ? (
            <Vacio
              icono="users"
              titulo="Ningún beneficiario"
              texto="Asígnale los beneficiarios que acompaña. También se asignan solos cuando lo eligen en el formulario."
              accion={p.estado === 'activo' ? 'Asignar beneficiario' : undefined}
              onAccion={p.estado === 'activo' ? () => setAcompanar(true) : undefined}
            />
          ) : (
            <ul className="filas filas-con-accion">
              {[...actuales, ...pasados].map((x) => (
                <li key={`${x.numero_identificacion}-${x.fecha_inicio}`}>
                  <Link to={`/beneficiarios/${x.numero_identificacion}`}>
                    <Avatar nombres={x.nombres} apellidos={x.apellidos} />
                    <span className="fila-texto">
                      <strong>{x.nombres} {x.apellidos}</strong>
                      <span>Desde {fecha(x.fecha_inicio)}{x.fecha_fin ? ` hasta ${fecha(x.fecha_fin)}` : ''}</span>
                    </span>
                    {x.fecha_fin ? <span className="badge b-sin">Terminó</span> : <Estado valor={x.estado} />}
                  </Link>
                  {!x.fecha_fin && (
                    terminar === x.numero_identificacion ? (
                      <span className="confirmar-asignar">
                        <button className="btn-suave peligro" onClick={() => terminarAcompanamiento(x.numero_identificacion)}>Sí, terminar</button>
                        <button className="btn-suave" onClick={() => setTerminar(null)}>No</button>
                      </span>
                    ) : (
                      <button className="btn-suave" onClick={() => setTerminar(x.numero_identificacion)} title="El acompañamiento queda en el historial con fecha de fin">Terminar</button>
                    )
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
        )}
      </div>

      {acompanar && (
        <AsignarPreceptuado
          profesor={p}
          actuales={actuales.map((x) => x.numero_identificacion)}
          onCerrar={() => setAcompanar(false)}
          onCambio={cargar}
        />
      )}
      {asignando && (
        <AsignarCursoProfesor profesor={p} onCerrar={() => setAsignando(false)} onCambio={cargar} />
      )}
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
