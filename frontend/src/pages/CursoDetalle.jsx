import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api'
import Estado from '../components/Estado'
import { Icono } from '../components/Iconos'
import { Avatar, Dialogo, Titulo, Vacio } from '../components/UI'
import { useResumen } from '../resumen'
import { fecha, horario } from '../util'

export default function CursoDetalle() {
  const { id } = useParams()
  const { recargar: recargarResumen } = useResumen()
  const [curso, setCurso] = useState(null)
  const [matriculas, setMatriculas] = useState([])
  const [error, setError] = useState('')
  const [abierto, setAbierto] = useState(false)
  const [q, setQ] = useState('')
  const [resultados, setResultados] = useState([])
  const [mensaje, setMensaje] = useState('')
  const [enviando, setEnviando] = useState(null)
  const [filtro, setFiltro] = useState('')

  const cargar = useCallback(async () => {
    try {
      const [c, m] = await Promise.all([api(`/cursos/${id}`), api(`/cursos/${id}/matriculas`)])
      setCurso(c)
      setMatriculas(m)
      setError('')
    } catch (e) {
      setError(e.message)
    }
  }, [id])

  useEffect(() => {
    cargar()
  }, [cargar])

  // Buscador de beneficiarios (espera a que termines de escribir)
  useEffect(() => {
    const texto = q.trim()
    if (texto.length < 2) {
      setResultados([])
      return
    }
    let vigente = true
    const t = setTimeout(() => {
      api(`/beneficiarios?q=${encodeURIComponent(texto)}&size=6`)
        .then((d) => vigente && setResultados(d.items))
        .catch((e) => vigente && setMensaje(e.message))
    }, 400)
    return () => {
      vigente = false
      clearTimeout(t)
    }
  }, [q])

  const inscritos = new Set(matriculas.map((m) => m.numero_identificacion_persona))

  async function matricular(documento) {
    setMensaje('')
    setEnviando(documento)
    try {
      await api(`/cursos/${id}/matriculas`, {
        method: 'POST',
        body: { numero_identificacion_persona: documento },
      })
      // Si estaba Admitido, el sistema lo pasa a Matriculado
      setResultados((lista) =>
        lista.map((b) => (b.numero_identificacion === documento ? { ...b, estado: 'matriculado' } : b)),
      )
      await cargar()
      recargarResumen()
    } catch (err) {
      setMensaje(err.message)
    } finally {
      setEnviando(null)
    }
  }

  if (!curso) {
    return (
      <>
        <Link to="/cursos" className="volver">← Cursos</Link>
        {error ? <div className="alerta" role="alert">{error}</div> : <div className="glass esqueleto" style={{ height: 180 }} />}
      </>
    )
  }

  const visibles = matriculas.filter((m) =>
    `${m.nombres} ${m.apellidos} ${m.numero_identificacion_persona}`.toLowerCase().includes(filtro.trim().toLowerCase()),
  )

  return (
    <>
      <Link to="/cursos" className="volver">← Cursos</Link>

      <section className="glass ficha-heroe aparecer">
        <div className="heroe-identidad">
          <span className="heroe-icono"><Icono nombre="book" /></span>
          <div>
            <div className="heroe-titulo">
              <Titulo>{curso.nombre}</Titulo>
              {curso.es_calificable && <span className="badge b-egresado">Calificable</span>}
            </div>
            <p className="tenue">
              {curso.programa} · Profesor:{' '}
              <Link to={`/profesores/${curso.numero_identificacion_profesor}`} className="enlace-dato">{curso.profesor}</Link>
            </p>
          </div>
        </div>
        <div className="acciones">
          <Link to={`/cursos/${id}/editar`} className="btn-suave"><Icono nombre="settings" /> Editar curso</Link>
          <button className="btn" onClick={() => { setMensaje(''); setAbierto(true) }}>
            <Icono nombre="userPlus" /> Matricular
          </button>
        </div>
        <ul className="heroe-datos">
          <li>
            <span>Profesor</span>
            <strong><Link to={`/profesores/${curso.numero_identificacion_profesor}`} className="enlace-dato">{curso.profesor}</Link></strong>
          </li>
          <li><span>Inscritos</span><strong>{curso.matriculados}</strong></li>
          <li><span>Horario</span><strong>{horario(curso)}</strong></li>
          <li><span>Inicio</span><strong>{fecha(curso.fecha_inicio)}</strong></li>
          <li><span>Fin</span><strong>{fecha(curso.fecha_fin)}</strong></li>
        </ul>
      </section>

      <section className="glass tabla-caja bloque">
        <div className="tabla-cab">
          <div>
            <h2>Inscritos</h2>
            <p className="tenue pequeno">Beneficiarios matriculados en este curso</p>
          </div>
          {matriculas.length > 0 && (
            <div className="campo-busqueda pequeno-campo">
              <Icono nombre="search" />
              <input placeholder="Filtrar inscritos" value={filtro} onChange={(e) => setFiltro(e.target.value)} />
            </div>
          )}
        </div>
        {matriculas.length === 0 ? (
          <Vacio
            icono="users"
            titulo="Aún no hay inscritos"
            texto="Solo se pueden matricular beneficiarios en estado Admitido o Matriculado."
            accion="Matricular el primero"
            onAccion={() => setAbierto(true)}
          />
        ) : (
          <table className="tabla">
            <thead>
              <tr>
                <th>Beneficiario</th>
                <th>Documento</th>
                <th>Asistencias</th>
                <th>Resultado</th>
                <th>Nota</th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((m) => (
                <tr key={m.id_matricula}>
                  <td className="nombre">
                    <Link to={`/beneficiarios/${m.numero_identificacion_persona}`} className="celda-persona enlace-limpio">
                      <Avatar nombres={m.nombres} apellidos={m.apellidos} />
                      {m.nombres} {m.apellidos}
                    </Link>
                  </td>
                  <td className="doc">{m.numero_identificacion_persona}</td>
                  <td>{m.numero_asistencias}</td>
                  <td>
                    <span className={`badge ${m.aprobo === null ? 'b-sin' : m.aprobo ? 'b-matriculado' : 'b-no_admitido'}`}>
                      {m.aprobo === null ? 'En curso' : m.aprobo ? 'Aprobó' : 'No aprobó'}
                    </span>
                  </td>
                  <td>{m.nota_definitiva ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <Dialogo
        abierto={abierto}
        titulo="Matricular beneficiario"
        descripcion="Busca por nombre o documento. Solo se matriculan beneficiarios admitidos o matriculados."
        onCerrar={() => { setAbierto(false); setQ('') }}
      >
        <div className="dialogo-form">
          <div className="campo-busqueda">
            <Icono nombre="search" />
            <input placeholder="Escribe al menos 2 letras o números" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          {q.trim().length >= 2 && resultados.length === 0 && <p className="tenue pequeno">Sin coincidencias.</p>}
          <ul className="filas">
            {resultados.map((b) => {
              const ya = inscritos.has(b.numero_identificacion)
              const puede = ['admitido', 'matriculado'].includes(b.estado)
              return (
                <li key={b.numero_identificacion}>
                  <div className="fila-estatica">
                    <Avatar nombres={b.nombres} apellidos={b.apellidos} />
                    <span className="fila-texto">
                      <strong>{b.nombres} {b.apellidos}</strong>
                      <span>{b.tipo_identificacion} {b.numero_identificacion}</span>
                    </span>
                    <Estado valor={b.estado} />
                    <button
                      type="button"
                      className={ya ? 'btn-suave' : 'btn'}
                      disabled={ya || !puede || enviando === b.numero_identificacion}
                      onClick={() => matricular(b.numero_identificacion)}
                      title={!puede ? 'Debe estar Admitido o Matriculado' : undefined}
                    >
                      {ya ? 'Inscrito' : enviando === b.numero_identificacion ? '…' : 'Matricular'}
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
          {mensaje && <div className="alerta" role="alert">{mensaje}</div>}
        </div>
      </Dialogo>
    </>
  )
}
