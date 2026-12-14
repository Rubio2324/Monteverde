import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth'
import EstadoInscripcion from '../components/EstadoInscripcion'
import { ETIQUETAS } from '../components/Estado'
import { Icono } from '../components/Iconos'
import { seguirCursor, useContador } from '../hooks'
import { useResumen } from '../resumen'
import { hora } from '../util'
import { Titulo } from '../components/UI'

const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']
const MESES_LARGOS = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
]

function saludo() {
  const h = new Date().getHours()
  if (h < 5) return 'Buenas noches'
  if (h < 12) return 'Buenos días'
  if (h < 19) return 'Buenas tardes'
  return 'Buenas noches'
}

function fechaLarga() {
  const t = new Date().toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })
  return t.charAt(0).toUpperCase() + t.slice(1)
}

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`

function hace(iso) {
  if (!iso) return ''
  const seg = (new Date(iso).getTime() - Date.now()) / 1000
  const rtf = new Intl.RelativeTimeFormat('es', { numeric: 'auto' })
  const pasos = [
    [60, 'second'], [3600, 'minute'], [86400, 'hour'], [604800, 'day'], [2629800, 'week'],
  ]
  let anterior = 1
  for (const [limite, unidad] of pasos) {
    if (Math.abs(seg) < limite) return rtf.format(Math.round(seg / anterior), unidad)
    anterior = limite
  }
  return new Date(iso).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' })
}

// La frase que orienta al usuario sobre que hacer primero
function fraseGuia(r) {
  const cuenta = (clave) => r.por_estado.find((e) => e.clave === clave)?.total ?? 0
  const partes = []
  if (r.pendientes) partes.push(plural(r.pendientes, 'inscripción por revisar', 'inscripciones por revisar'))
  if (r.beneficiarios_en_revision)
    partes.push(plural(r.beneficiarios_en_revision, 'beneficiario en revisión', 'beneficiarios en revisión'))
  const aspirantes = cuenta('aspirante')
  if (aspirantes) partes.push(plural(aspirantes, 'aspirante espera', 'aspirantes esperan') + ' decisión de admisión')
  const admitidos = cuenta('admitido')
  if (admitidos) partes.push(plural(admitidos, 'admitido listo', 'admitidos listos') + ' para matricular')
  if (!partes.length) return 'Todo está al día: no hay inscripciones ni admisiones pendientes.'
  const ultima = partes.pop()
  return `Tienes ${partes.length ? partes.join(', ') + ' y ' : ''}${ultima}.`
}

function Cifra({ icono, titulo, valor, detalle, a, tono, i }) {
  const n = useContador(valor)
  return (
    <Link to={a} className={`glass cifra tono-${tono} aparecer`} style={{ '--i': i }} onMouseMove={seguirCursor}>
      <span className="cifra-icono"><Icono nombre={icono} /></span>
      <span className="cifra-titulo">{titulo}</span>
      <strong className="cifra-valor">{n.toLocaleString('es-CO')}</strong>
      <span className="cifra-detalle">{detalle}</span>
    </Link>
  )
}

function GraficoMeses({ datos }) {
  const [activo, setActivo] = useState(datos.length - 1)
  const max = Math.max(1, ...datos.map((d) => d.total))
  const total = datos.reduce((s, d) => s + d.total, 0)
  const sel = datos[activo]
  const mes = new Date(sel.mes + 'T00:00:00')
  return (
    <section className="glass seccion grafico aparecer" style={{ '--i': 4 }}>
      <div className="seccion-titulo">
        <div>
          <h2>Inscripciones recibidas</h2>
          <p className="tenue pequeno">Últimos 12 meses · {plural(total, 'respuesta', 'respuestas')}</p>
        </div>
        <div className="grafico-dato">
          <strong>{sel.total}</strong>
          <span>{MESES_LARGOS[mes.getMonth()]} {mes.getFullYear()}</span>
        </div>
      </div>
      <div className="barras" onMouseLeave={() => setActivo(datos.length - 1)}>
        {datos.map((d, i) => {
          const m = new Date(d.mes + 'T00:00:00')
          return (
            <button
              key={d.mes}
              className={`barra-col${i === activo ? ' activa' : ''}${i === datos.length - 1 ? ' actual' : ''}`}
              style={{ '--i': i }}
              onMouseEnter={() => setActivo(i)}
              onFocus={() => setActivo(i)}
              aria-label={`${MESES_LARGOS[m.getMonth()]}: ${d.total}`}
            >
              <span className="barra-pista">
                <span className="barra-relleno" style={{ height: `${Math.max(d.total ? 6 : 2, (d.total / max) * 100)}%` }} />
              </span>
              <span className="barra-mes">{MESES[m.getMonth()]}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

function Distribucion({ por_estado, total }) {
  const con = por_estado.filter((e) => e.total > 0)
  return (
    <section className="glass seccion aparecer" style={{ '--i': 5 }}>
      <div className="seccion-titulo">
        <div>
          <h2>Beneficiarios por estado</h2>
          <p className="tenue pequeno">Estado vigente de {plural(total, 'beneficiario', 'beneficiarios')}</p>
        </div>
        <Link to="/beneficiarios" className="enlace-acento">Ver todos</Link>
      </div>
      <div className="segmentos">
        {con.map((e) => (
          <span key={e.clave} className={`segmento e-${e.clave}`} style={{ flexGrow: e.total }} title={`${ETIQUETAS[e.clave]}: ${e.total}`} />
        ))}
        {!con.length && <span className="segmento vacio-seg" style={{ flexGrow: 1 }} />}
      </div>
      <ul className="leyenda">
        {por_estado.map((e) => (
          <li key={e.clave}>
            <Link to={`/beneficiarios?estado=${e.clave}`}>
              <span className={`leyenda-punto e-${e.clave}`} />
              <span className="leyenda-nombre">{ETIQUETAS[e.clave]}</span>
              <span className="leyenda-pct">{total ? Math.round((e.total / total) * 100) : 0}%</span>
              <strong>{e.total}</strong>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Pasos({ r }) {
  const cuenta = (clave) => r.por_estado.find((e) => e.clave === clave)?.total ?? 0
  const pasos = [
    {
      titulo: 'Recibir inscripciones',
      texto: 'Se traen del formulario con «Importar respuestas».',
      valor: null,
      a: '/inscripciones',
      accion: 'Ver inscripciones',
    },
    {
      titulo: 'Revisar casos especiales',
      texto: 'Documentos repetidos o datos que no coinciden.',
      valor: r.pendientes,
      a: '/inscripciones?estado=revision',
      accion: 'Revisar',
    },
    {
      titulo: 'Decidir la admisión',
      texto: 'Admitir o no admitir a cada aspirante.',
      valor: cuenta('aspirante'),
      a: '/beneficiarios?estado=aspirante',
      accion: 'Ver aspirantes',
    },
    {
      titulo: 'Matricular en cursos',
      texto: 'Los admitidos pueden matricularse.',
      valor: cuenta('admitido'),
      a: '/beneficiarios?estado=admitido',
      accion: 'Ver admitidos',
    },
  ]
  return (
    <section className="glass seccion aparecer" style={{ '--i': 6 }}>
      <div className="seccion-titulo">
        <div>
          <h2>Flujo de trabajo</h2>
          <p className="tenue pequeno">Del formulario a la matrícula</p>
        </div>
        <Link to="/guia" className="enlace-acento">Guía</Link>
      </div>
      <ol className="pasos">
        {pasos.map((p, i) => {
          const listo = p.valor === 0
          return (
            <li key={p.titulo} className={listo ? 'listo' : p.valor ? 'pendiente' : ''}>
              <span className="paso-num">{listo ? <Icono nombre="check" /> : i + 1}</span>
              <div className="paso-texto">
                <strong>{p.titulo}</strong>
                <span>{listo ? 'Al día' : p.texto}</span>
              </div>
              {p.valor > 0 && (
                <Link to={p.a} className="paso-accion">
                  {p.valor} <Icono nombre="arrow" />
                </Link>
              )}
            </li>
          )
        })}
      </ol>
    </section>
  )
}

function Ultimas({ items }) {
  return (
    <section className="glass seccion aparecer" style={{ '--i': 7 }}>
      <div className="seccion-titulo">
        <div>
          <h2>Últimas inscripciones</h2>
          <p className="tenue pequeno">Importadas desde el formulario</p>
        </div>
        <Link to="/inscripciones" className="enlace-acento">Ver todas</Link>
      </div>
      {items.length === 0 ? (
        <p className="vacio-mini">Aún no han llegado respuestas del formulario.</p>
      ) : (
        <ul className="filas">
          {items.map((i) => (
            <li key={i.id}>
              <Link to={`/inscripciones/${i.id}`}>
                <span className="fila-icono"><Icono nombre="inbox" /></span>
                <span className="fila-texto">
                  <strong>{i.nombre || (i.numero_identificacion ? `Documento ${i.numero_identificacion}` : `Respuesta #${i.id}`)}</strong>
                  <span>{hace(i.fecha)}</span>
                </span>
                <EstadoInscripcion valor={i.estado} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function Cursos({ items, vigentes, matriculas }) {
  return (
    <section className="glass seccion aparecer" style={{ '--i': 8 }}>
      <div className="seccion-titulo">
        <div>
          <h2>Cursos</h2>
          <p className="tenue pequeno">{plural(vigentes, 'vigente', 'vigentes')} · {plural(matriculas, 'matrícula', 'matrículas')}</p>
        </div>
        <Link to="/cursos" className="enlace-acento">Ver todos</Link>
      </div>
      {items.length === 0 ? (
        <p className="vacio-mini">
          No hay cursos activos. <Link to="/cursos/nuevo" className="enlace">Crear el primero</Link>
        </p>
      ) : (
        <ul className="filas">
          {items.map((c) => {
            const f = c.fecha_inicio ? new Date(c.fecha_inicio + 'T00:00:00') : null
            return (
              <li key={c.id_curso}>
                <Link to={`/cursos/${c.id_curso}`}>
                  <span className="fecha-chip">
                    {f ? (
                      <>
                        <strong>{f.getDate()}</strong>
                        <span>{MESES[f.getMonth()]}</span>
                      </>
                    ) : (
                      <Icono nombre="calendar" />
                    )}
                  </span>
                  <span className="fila-texto">
                    <strong>{c.nombre}</strong>
                    <span>
                      {c.programa}
                      {c.dia ? ` · ${c.dia}` : ''}
                      {c.hora_inicio ? ` ${hora(c.hora_inicio)}` : ''}
                    </span>
                  </span>
                  <span className="fila-num">{c.matriculados}<span>inscritos</span></span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

function Programas({ items }) {
  const max = Math.max(1, ...items.map((p) => p.total))
  return (
    <section className="glass seccion aparecer" style={{ '--i': 9 }}>
      <div className="seccion-titulo">
        <div>
          <h2>Por programa</h2>
          <p className="tenue pequeno">Beneficiarios inscritos</p>
        </div>
      </div>
      <ul className="programas">
        {items.map((p, i) => (
          <li key={p.clave}>
            <div className="programa-cab">
              <span>{p.clave}</span>
              <strong>{p.total}</strong>
            </div>
            <span className="programa-pista">
              <span className="programa-relleno" style={{ width: `${(p.total / max) * 100}%`, '--i': i }} />
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Esqueleto() {
  return (
    <div className="tablero">
      <div className="cifras">
        {[0, 1, 2, 3].map((i) => <div key={i} className="glass esqueleto" style={{ height: 150 }} />)}
      </div>
      <div className="tablero-fila">
        <div className="glass esqueleto" style={{ height: 300 }} />
        <div className="glass esqueleto" style={{ height: 300 }} />
      </div>
    </div>
  )
}

export default function Dashboard() {
  const { user } = useAuth()
  const { resumen: r, error, recargar } = useResumen()
  const cuenta = (clave) => r?.por_estado.find((e) => e.clave === clave)?.total ?? 0

  return (
    <>
      <section className="bienvenida">
        <div>
          <span className="bienvenida-fecha">{fechaLarga()}</span>
          <Titulo>
            {saludo()}, {user.nombres.split(' ')[0]}
          </Titulo>
          <p>{r ? fraseGuia(r) : 'Preparando el resumen del día…'}</p>
        </div>
        <div className="bienvenida-acciones">
          <Link to="/beneficiarios/nuevo" className="btn-suave btn-grande">
            <Icono nombre="userPlus" /> Nuevo beneficiario
          </Link>
          <Link to={r?.pendientes ? '/inscripciones?estado=revision' : '/inscripciones'} className="btn btn-grande">
            <Icono nombre="inbox" /> {r?.pendientes ? `Revisar ${r.pendientes}` : 'Inscripciones'}
          </Link>
        </div>
      </section>

      {error && (
        <div className="alerta" role="alert">
          {error} <button className="btn-suave" onClick={recargar}>Reintentar</button>
        </div>
      )}

      {!r ? (
        !error && <Esqueleto />
      ) : (
        <div className="tablero">
          <div className="cifras">
            <Cifra
              i={0} icono="users" tono="verde" titulo="Beneficiarios" valor={r.beneficiarios} a="/beneficiarios"
              detalle={r.nuevos_mes ? `+${r.nuevos_mes} este mes` : `${plural(r.menores, 'menor', 'menores')} de edad`}
            />
            <Cifra
              i={1} icono="sparkle" tono="ambar" titulo="Aspirantes" valor={cuenta('aspirante')}
              a="/beneficiarios?estado=aspirante" detalle="Esperan decisión de admisión"
            />
            <Cifra
              i={2} icono="graduation" tono="teal" titulo="Matriculados" valor={cuenta('matriculado')}
              a="/beneficiarios?estado=matriculado"
              detalle={r.beneficiarios ? `${Math.round((cuenta('matriculado') / r.beneficiarios) * 100)}% del total` : 'Sin beneficiarios aún'}
            />
            <Cifra
              i={3} icono="book" tono="indigo" titulo="Cursos vigentes" valor={r.cursos_vigentes} a="/cursos"
              detalle={plural(r.matriculas, 'matrícula', 'matrículas')}
            />
          </div>

          <div className="tablero-fila ancha">
            <GraficoMeses datos={r.inscripciones_por_mes} />
            <Distribucion por_estado={r.por_estado} total={r.beneficiarios} />
          </div>

          <div className="tablero-fila tres">
            <Pasos r={r} />
            <Ultimas items={r.ultimas_inscripciones} />
            <div className="columna">
              <Cursos items={r.proximos_cursos} vigentes={r.cursos_vigentes} matriculas={r.matriculas} />
              {r.por_programa.length > 0 && <Programas items={r.por_programa} />}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
