import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { useCatalogos } from '../catalogos'
import { useContador } from '../hooks'
import { Icono } from '../components/Iconos'
import { Pildoras, Titulo, Vacio } from '../components/UI'
import { horario } from '../util'

// Estado de cada curso segun sus fechas (lo calcula el backend)
const ESTADOS = [
  { valor: 'en_curso', nombre: 'En curso' },
  { valor: 'por_iniciar', nombre: 'Por iniciar' },
  { valor: 'finalizado', nombre: 'Finalizado' },
  { valor: 'sin_fechas', nombre: 'Sin fechas' },
]
const NOMBRE_ESTADO = Object.fromEntries(ESTADOS.map((e) => [e.valor, e.nombre]))

const DIA = 86400000
const aFecha = (iso) => new Date(`${iso}T00:00:00`)
const diasEntre = (a, b) => Math.round((aFecha(b) - aFecha(a)) / DIA)
const fechaCorta = (iso) =>
  iso ? aFecha(iso).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }).replace('.', '') : '—'
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`
const decimal = (n) => (n == null ? '—' : n.toLocaleString('es-CO', { maximumFractionDigits: 1 }))

function Cifra({ icono, titulo, valor, texto, detalle, tono, i }) {
  const n = useContador(typeof valor === 'number' ? valor : 0)
  return (
    <div className={`glass cifra tono-${tono} aparecer`} style={{ '--i': i }}>
      <span className="cifra-icono"><Icono nombre={icono} /></span>
      <span className="cifra-titulo">{titulo}</span>
      <strong className="cifra-valor">{texto ?? n.toLocaleString('es-CO')}</strong>
      <span className="cifra-detalle">{detalle}</span>
    </div>
  )
}

// Barras horizontales: cursos con mas inscritos, coloreados por estado
function InscritosPorCurso({ cursos, programas }) {
  const maxProg = Math.max(1, ...programas.map((p) => p.total))
  const top = [...cursos].sort((a, b) => b.matriculados - a.matriculados).slice(0, 8)
  const max = Math.max(1, ...top.map((c) => c.matriculados))
  const presentes = ESTADOS.filter((e) => top.some((c) => c.estado === e.valor))
  return (
    <section className="glass seccion panel-columna aparecer" style={{ '--i': 4 }}>
      <div className="seccion-titulo">
        <div>
          <h2>Inscritos por curso</h2>
          <p className="tenue pequeno">
            {cursos.length > top.length ? `Los ${top.length} cursos con más matrículas` : 'Matrículas de cada curso'}
          </p>
        </div>
      </div>
      {top.length === 0 ? (
        <p className="vacio-mini">Todavía no hay cursos.</p>
      ) : (
        <>
          <ul className="hbarras">
            {top.map((c, i) => (
              <li key={c.id_curso} className={`ec-${c.estado}`}>
                <Link
                  to={`/cursos/${c.id_curso}`}
                  title={`${c.nombre}: ${plural(c.matriculados, 'inscrito', 'inscritos')} · ${NOMBRE_ESTADO[c.estado]}`}
                >
                  <span className="hbarra-nombre">{c.nombre}</span>
                  <span className="hbarra-pista">
                    <span
                      className="hbarra-relleno"
                      style={{ '--i': i, width: `${Math.max(2, (c.matriculados / max) * 100)}%` }}
                    />
                  </span>
                  <strong className="hbarra-valor">{c.matriculados}</strong>
                </Link>
              </li>
            ))}
            {/* Con pocos cursos se muestran espacios libres que invitan a crear otro */}
            {Array.from({ length: cursos.length < 4 ? Math.max(1, 3 - cursos.length) : 0 }, (_, i) => (
              <li key={`libre-${i}`} className="hbarra-fantasma">
                <Link to="/cursos/nuevo" tabIndex={i ? -1 : undefined} aria-hidden={i ? true : undefined}>
                  <span className="hbarra-nombre">{i === 0 && <><Icono nombre="plus" /> Agregar otro curso</>}</span>
                  <span className="hbarra-pista" />
                  <span />
                </Link>
              </li>
            ))}
          </ul>
          <ul className="leyenda-linea" aria-label="Color según el estado del curso">
            {presentes.map((e) => (
              <li key={e.valor} className={`ec-${e.valor}`}><span className="leyenda-punto" />{e.nombre}</li>
            ))}
          </ul>
        </>
      )}
      {programas.length > 0 && (
        <div className="panel-pie">
          <h3 className="subtitulo-seccion">Matrículas por programa</h3>
          <ul className="programas">
            {programas.map((p, i) => (
              <li key={p.clave}>
                <div className="programa-cab">
                  <span>{p.clave}</span>
                  <strong>{p.total}</strong>
                </div>
                <span className="programa-pista">
                  <span className="programa-relleno" style={{ '--i': i, width: `${(p.total / maxProg) * 100}%` }} />
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}

// Proximos inicios y cierres de cursos, del mas cercano al mas lejano
function proximasFechas(cursos, hoy, limite = 3) {
  const hitos = []
  for (const c of cursos) {
    if (c.estado === 'por_iniciar' && c.fecha_inicio) hitos.push({ c, dias: diasEntre(hoy, c.fecha_inicio), tipo: 'Empieza' })
    if (c.estado === 'en_curso' && c.fecha_fin) hitos.push({ c, dias: diasEntre(hoy, c.fecha_fin), tipo: 'Termina' })
  }
  return hitos.sort((a, b) => a.dias - b.dias).slice(0, limite)
}

const cuando = (dias) => (dias === 0 ? 'hoy' : dias === 1 ? 'mañana' : `en ${dias} días`)

// Anillo con la oferta por estado y las fechas que se vienen
function EstadoOferta({ datos, onEstado }) {
  const hitos = proximasFechas(datos.cursos, datos.hoy)
  const R = 52
  const C = 2 * Math.PI * R
  const hueco = datos.total > 1 ? 4 : 0
  let acumulado = 0
  const arcos = datos.por_estado
    .filter((e) => e.total > 0)
    .map((e) => {
      const largo = (e.total / Math.max(1, datos.total)) * C
      const arco = { ...e, largo: Math.max(0, largo - hueco), inicio: acumulado }
      acumulado += largo
      return arco
    })
  return (
    <section className="glass seccion panel-columna aparecer" style={{ '--i': 5 }}>
      <div className="seccion-titulo">
        <div>
          <h2>Estado de la oferta</h2>
          <p className="tenue pequeno">Según las fechas de inicio y fin</p>
        </div>
      </div>
      <div className="anillo-caja">
        <svg className="anillo" viewBox="0 0 140 140" role="img" aria-label={`${datos.total} cursos por estado`}>
          <circle cx="70" cy="70" r={R} className="anillo-fondo" />
          {arcos.map((a, i) => (
            <circle
              key={a.clave}
              cx="70"
              cy="70"
              r={R}
              className={`anillo-arco ec-${a.clave}`}
              style={{ '--i': i, strokeDasharray: `${a.largo} ${C - a.largo}`, strokeDashoffset: -a.inicio }}
            >
              <title>{`${NOMBRE_ESTADO[a.clave]}: ${a.total}`}</title>
            </circle>
          ))}
          <text x="70" y="68" className="anillo-valor">{datos.total}</text>
          <text x="70" y="86" className="anillo-etiqueta">cursos</text>
        </svg>
        <ul className="leyenda">
          {datos.por_estado.map((e) => (
            <li key={e.clave} className={`ec-${e.clave}`}>
              <button type="button" onClick={() => onEstado(e.clave)} disabled={!e.total}>
                <span className="leyenda-punto" />
                <span>{NOMBRE_ESTADO[e.clave]}</span>
                <strong>{e.total}</strong>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="panel-pie">
        <h3 className="subtitulo-seccion">Próximas fechas</h3>
        {hitos.length === 0 ? (
          <p className="vacio-mini">No hay inicios ni cierres pendientes.</p>
        ) : (
          <ul className="filas hitos">
            {hitos.map(({ c, dias, tipo }) => (
              <li key={`${c.id_curso}-${tipo}`} className={`ec-${c.estado}`}>
                <Link to={`/cursos/${c.id_curso}`}>
                  <span className="fecha-chip">
                    <strong>{aFecha(tipo === 'Empieza' ? c.fecha_inicio : c.fecha_fin).getDate()}</strong>
                    <span>{fechaCorta(tipo === 'Empieza' ? c.fecha_inicio : c.fecha_fin).split(' ').pop()}</span>
                  </span>
                  <span className="fila-texto">
                    <strong>{c.nombre}</strong>
                    <span>{tipo} {cuando(dias)}</span>
                  </span>
                  <span className="estado-curso"><span className="leyenda-punto" />{NOMBRE_ESTADO[c.estado]}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}

// Texto bajo el medidor de tiempo del curso
function textoAvance(c, hoy) {
  if (c.estado === 'por_iniciar') {
    const d = diasEntre(hoy, c.fecha_inicio)
    return d === 1 ? 'Empieza mañana' : `Empieza en ${d} días`
  }
  if (c.estado === 'finalizado') return `Terminó hace ${plural(diasEntre(c.fecha_fin, hoy), 'día', 'días')}`
  if (c.estado === 'en_curso') {
    if (!c.fecha_fin) return 'Sin fecha de cierre'
    const d = diasEntre(hoy, c.fecha_fin)
    return d === 0 ? 'Termina hoy' : `Faltan ${plural(d, 'día', 'días')}`
  }
  return 'Sin fechas definidas'
}

function TarjetaCurso({ c, hoy, i }) {
  const avance = c.avance ?? (c.estado === 'finalizado' ? 1 : 0)
  const conResultado = c.aprobados + c.reprobados
  return (
    <article className={`glass curso-tarjeta elevable aparecer ec-${c.estado}`} style={{ '--i': Math.min(i, 8) + 6 }}>
      <div className="curso-cab">
        <span className="curso-icono"><Icono nombre="book" /></span>
        <div className="curso-nombre">
          <Link to={`/cursos/${c.id_curso}`}>{c.nombre}</Link>
          <span>{c.programa}</span>
        </div>
        <span className="estado-curso"><span className="leyenda-punto" />{NOMBRE_ESTADO[c.estado]}</span>
      </div>

      <div className="curso-cifra">
        <strong>{c.matriculados}</strong>
        <span>{c.matriculados === 1 ? 'inscrito' : 'inscritos'}</span>
      </div>

      <div
        className="medidor"
        role="img"
        aria-label={`Avance del curso: ${Math.round(avance * 100)} %. ${textoAvance(c, hoy)}`}
      >
        <span className="medidor-relleno" style={{ '--avance': avance, '--i': i }} />
        {c.estado === 'en_curso' && c.avance != null && (
          <span className="medidor-hoy" style={{ left: `${avance * 100}%` }}><em>hoy</em></span>
        )}
      </div>
      <div className="medidor-pie">
        <span>{fechaCorta(c.fecha_inicio)}</span>
        <strong>{textoAvance(c, hoy)}</strong>
        <span>{fechaCorta(c.fecha_fin)}</span>
      </div>

      <ul className="curso-datos">
        <li>
          <Icono nombre="profesor" />
          {c.numero_identificacion_profesor ? (
            <Link to={`/profesores/${c.numero_identificacion_profesor}`} className="enlace-dato" title="Ver profesor">{c.profesor}</Link>
          ) : c.profesor}
        </li>
        <li><Icono nombre="calendar" />{horario(c)}</li>
        <li>
          <Icono nombre="check" />
          {!c.matriculados
            ? 'Sin estudiantes aún'
            : c.asistencia_promedio == null
              ? 'Sin asistencias registradas'
              : `${decimal(c.asistencia_promedio)} asistencias en promedio`}
        </li>
        {c.es_calificable && (
          <li>
            <Icono nombre="graduation" />
            {conResultado
              ? `${c.aprobados} de ${conResultado} aprobados · nota ${decimal(c.nota_promedio)}`
              : 'Sin notas definitivas'}
          </li>
        )}
      </ul>

      <div className="curso-acciones">
        <Link to={`/cursos/${c.id_curso}/editar`} className="btn-suave">Editar</Link>
        <Link to={`/cursos/${c.id_curso}`} className="btn-suave primario">
          Inscritos <Icono nombre="arrow" />
        </Link>
      </div>
    </article>
  )
}

export default function Cursos() {
  const cat = useCatalogos()
  const [datos, setDatos] = useState(null)
  const [error, setError] = useState('')
  const [estado, setEstado] = useState('todos')
  const [programa, setPrograma] = useState('')
  const [profesor, setProfesor] = useState('')

  useEffect(() => {
    let vigente = true
    api('/resumen/cursos')
      .then((d) => vigente && setDatos(d))
      .catch((e) => vigente && setError(e.message))
    return () => {
      vigente = false
    }
  }, [])

  const delPrograma = useMemo(
    () =>
      (datos?.cursos ?? []).filter(
        (c) => (!programa || String(c.id_programa) === programa) && (!profesor || c.numero_identificacion_profesor === profesor),
      ),
    [datos, programa, profesor],
  )
  // Profesores que tienen cursos, para el filtro
  const profesores = useMemo(() => {
    const vistos = new Map()
    for (const c of datos?.cursos ?? []) vistos.set(c.numero_identificacion_profesor, c.profesor)
    return [...vistos].sort((a, b) => a[1].localeCompare(b[1]))
  }, [datos])
  const visibles = delPrograma.filter((c) => estado === 'todos' || c.estado === estado)
  const cuenta = (valor) => delPrograma.filter((c) => c.estado === valor).length

  const enCurso = datos?.por_estado.find((e) => e.clave === 'en_curso')?.total ?? 0
  const porIniciar = datos?.por_estado.find((e) => e.clave === 'por_iniciar')?.total ?? 0
  const calificados = (datos?.aprobados ?? 0) + (datos?.reprobados ?? 0)

  function elegirEstado(valor) {
    setEstado(valor)
    document.getElementById('lista-cursos')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <>
      <div className="cabecera">
        <div>
          <Titulo>Cursos</Titulo>
          <p>
            {datos
              ? `${plural(datos.total, 'curso', 'cursos')} en la oferta: ${enCurso} en curso y ${porIniciar} por iniciar.`
              : 'Cargando la oferta académica…'}
          </p>
        </div>
        <Link to="/cursos/nuevo" className="btn btn-grande"><Icono nombre="plus" /> Nuevo curso</Link>
      </div>

      {error && <div className="alerta" role="alert">{error}</div>}

      {!datos && !error && (
        <div className="tablero">
          <div className="cifras">
            {[0, 1, 2, 3].map((i) => <div key={i} className="glass esqueleto" style={{ height: 140 }} />)}
          </div>
          <div className="glass esqueleto" style={{ height: 280 }} />
        </div>
      )}

      {datos && datos.total === 0 && (
        <section className="glass">
          <Vacio icono="book" titulo="No hay cursos todavía" texto="Crea el primer curso de la oferta académica." accion="Crear curso" a="/cursos/nuevo" />
        </section>
      )}

      {datos && datos.total > 0 && (
        <div className="tablero">
          <div className="cifras">
            <Cifra i={0} tono="verde" icono="calendar" titulo="En curso" valor={enCurso}
              detalle={`de ${plural(datos.total, 'curso', 'cursos')} · ${porIniciar} por iniciar`} />
            <Cifra i={1} tono="teal" icono="users" titulo="Matrículas" valor={datos.matriculas}
              detalle={`${decimal(datos.promedio_por_curso)} por curso en promedio`} />
            <Cifra i={2} tono="indigo" icono="check" titulo="Asistencia promedio"
              texto={decimal(datos.asistencia_promedio)} detalle="asistencias por estudiante" />
            <Cifra i={3} tono="ambar" icono="graduation" titulo="Aprobación"
              texto={calificados ? `${Math.round((datos.aprobados / calificados) * 100)} %` : '—'}
              detalle={calificados
                ? `${datos.aprobados} de ${calificados} con nota · ${datos.sin_resultado} sin nota`
                : 'Aún no hay notas definitivas'} />
          </div>

          <div className="tablero-fila ancha estirar">
            <InscritosPorCurso cursos={datos.cursos} programas={datos.por_programa} />
            <EstadoOferta datos={datos} onEstado={elegirEstado} />
          </div>

          <div className="cursos-filtros" id="lista-cursos">
            <Pildoras
              etiqueta="Filtrar por estado"
              valor={estado}
              onCambio={setEstado}
              opciones={[
                { valor: 'todos', nombre: 'Todos', cuenta: delPrograma.length },
                ...ESTADOS.filter((e) => cuenta(e.valor) > 0 || estado === e.valor).map((e) => ({
                  valor: e.valor, nombre: e.nombre, cuenta: cuenta(e.valor), clase: `ec-${e.valor}`,
                })),
              ]}
            />
            <div className="filtros-selectores">
              <select value={profesor} onChange={(e) => setProfesor(e.target.value)} aria-label="Filtrar por profesor">
                <option value="">Todos los profesores</option>
                {profesores.map(([doc, nombre]) => <option key={doc} value={doc}>{nombre}</option>)}
              </select>
              <select value={programa} onChange={(e) => setPrograma(e.target.value)} aria-label="Filtrar por programa">
                <option value="">Todos los programas</option>
                {cat?.programas.map((p) => (
                  <option key={p.id} value={p.id}>{p.nombre}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="cursos-rejilla">
            {visibles.map((c, i) => <TarjetaCurso key={c.id_curso} c={c} hoy={datos.hoy} i={i} />)}
            <Link to="/cursos/nuevo" className="curso-nuevo aparecer" style={{ '--i': Math.min(visibles.length, 8) + 6 }}>
              <span className="curso-nuevo-icono"><Icono nombre="plus" /></span>
              <strong>Nuevo curso</strong>
              <span>Agrega un curso a la oferta y asígnale un profesor</span>
            </Link>
          </div>
        </div>
      )}
    </>
  )
}
