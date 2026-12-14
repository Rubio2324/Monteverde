import { useCallback, useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../api'
import { nombreDe, useCatalogos } from '../catalogos'
import Acudientes from '../components/Acudientes'
import CursosDeBeneficiario from '../components/CursosDeBeneficiario'
import MatricularCursos from '../components/MatricularCursos'
import ElegirPreceptor from '../components/ElegirPreceptor'
import Estado, { ETIQUETAS } from '../components/Estado'
import { Icono } from '../components/Iconos'
import { Avatar, Aviso, Dialogo, Pestanas, Titulo } from '../components/UI'
import { useResumen } from '../resumen'
import { incoherencias } from '../coherencia'

// Mismas transiciones que valida el backend
const TRANSICIONES = {
  aspirante: ['admitido', 'no_admitido'],
  admitido: ['matriculado', 'retirado'],
  no_admitido: ['aspirante'],
  matriculado: ['egresado', 'retirado'],
  egresado: [],
  retirado: ['admitido'],
}

const DESCRIPCION_ESTADO = {
  aspirante: 'Vuelve a quedar en evaluación.',
  admitido: 'Cumple los requisitos. Al matricularlo en un curso pasa solo a Matriculado.',
  no_admitido: 'No continúa en el proceso por ahora.',
  matriculado: 'Ya está inscrito y asistiendo a cursos.',
  egresado: 'Terminó el programa.',
  retirado: 'Sale del programa; más adelante puede readmitirse.',
}

const fecha = (iso) => (iso ? iso.split('-').reverse().join('/') : '—')
const sn = (v) => (v === null || v === undefined ? null : v ? 'Sí' : 'No')

function edad(iso) {
  if (!iso) return null
  const n = new Date(iso + 'T00:00:00')
  const hoy = new Date()
  let e = hoy.getFullYear() - n.getFullYear()
  if (hoy.getMonth() < n.getMonth() || (hoy.getMonth() === n.getMonth() && hoy.getDate() < n.getDate())) e -= 1
  return e
}

function Dato({ etiqueta, valor, ancho }) {
  const vacio = valor === null || valor === undefined || valor === ''
  return (
    <div className={ancho ? 'dato ancho' : 'dato'}>
      <span>{etiqueta}</span>
      <strong className={vacio ? 'tenue' : ''}>{vacio ? 'Sin dato' : valor}</strong>
    </div>
  )
}

// Que deberia hacer el administrador con este beneficiario
function SiguientePaso({ ficha, acudientes, cursos, menor, onCambiarEstado, irA, vincular, matricular }) {
  if (!ficha.autoriza_tratamiento_datos) {
    return (
      <Aviso tono="error" icono="alert" titulo="Sin autorización de tratamiento de datos">
        Según la Ley 1581 de 2012 se necesita la autorización del titular o de su representante. Regístrala editando la ficha.
      </Aviso>
    )
  }
  const { documento, sacramentos } = incoherencias(ficha)
  if (documento || sacramentos) {
    return (
      <Aviso
        tono="error" icono="alert" titulo="Hay datos que no cuadran"
        accion={<Link to={`/beneficiarios/${ficha.numero_identificacion}/editar`} className="btn-suave">Corregir datos</Link>}
      >
        {[documento, sacramentos].filter(Boolean).join(' ')}
      </Aviso>
    )
  }
  if (!ficha.programas?.length) {
    return (
      <Aviso
        tono="alerta" icono="alert" titulo="No está inscrito en ningún programa"
        accion={<Link to={`/beneficiarios/${ficha.numero_identificacion}/editar`} className="btn-suave">Asignar programa</Link>}
      >
        Indica si pertenece a Juventus, Mejor Bachiller u otro programa para mostrarle los cursos que le corresponden.
      </Aviso>
    )
  }
  const estado = ficha.estado || 'aspirante'
  if (estado === 'matriculado' && cursos.length === 0) {
    return (
      <Aviso
        tono="alerta" icono="alert" titulo="Está como Matriculado, pero no tiene cursos"
        accion={<button className="btn-suave" onClick={matricular}>Matricular en un curso</button>}
      >
        Matricúlalo en el curso que le corresponde para que su estado sea coherente.
      </Aviso>
    )
  }
  if (estado === 'aspirante' && menor && acudientes.length === 0) {
    return (
      <Aviso
        tono="alerta" icono="alert" titulo="Falta un acudiente"
        accion={<button className="btn-suave" onClick={vincular}>Vincular acudiente</button>}
      >
        Es menor de edad: vincula un acudiente antes de decidir su admisión.
      </Aviso>
    )
  }
  if (estado === 'aspirante') {
    return (
      <Aviso tono="info" icono="sparkle" titulo="Siguiente paso: decidir la admisión"
        accion={<button className="btn" onClick={onCambiarEstado}>Decidir admisión</button>}>
        Revisa sus datos y acudientes, y márcalo como Admitido o No admitido.
      </Aviso>
    )
  }
  if (estado === 'admitido' && cursos.length === 0) {
    return (
      <Aviso tono="info" icono="book" titulo="Siguiente paso: matricular en un curso"
        accion={<button className="btn" onClick={matricular}>Ver cursos</button>}>
        Ya fue admitido. Elige el curso de su programa y matricúlalo; su estado pasará a Matriculado.
      </Aviso>
    )
  }
  return null
}

export default function BeneficiarioFicha() {
  const { documento } = useParams()
  const [params, setParams] = useSearchParams()
  const cat = useCatalogos()
  const { recargar: recargarResumen } = useResumen()
  const [ficha, setFicha] = useState(null)
  const [historial, setHistorial] = useState([])
  const [acudientes, setAcudientes] = useState([])
  const [cursos, setCursos] = useState([])
  const [error, setError] = useState('')
  const [dialogo, setDialogo] = useState(false)
  const [nuevo, setNuevo] = useState('')
  const [obs, setObs] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [matriculando, setMatriculando] = useState(false)
  const [eligiendoPreceptor, setEligiendoPreceptor] = useState(false)
  const [quitandoPreceptor, setQuitandoPreceptor] = useState(false)
  const pestana = params.get('ver') || 'resumen'
  const irA = (id) => setParams(id === 'resumen' ? {} : { ver: id }, { replace: true })
  // Lleva a la pestana de acudientes y abre de una vez la ventana para vincular uno
  const vincular = () => setParams({ ver: 'acudientes', vincular: '1' }, { replace: true })

  const cargar = useCallback(async () => {
    try {
      const [f, h, a, c] = await Promise.all([
        api(`/beneficiarios/${documento}`),
        api(`/beneficiarios/${documento}/historial`),
        api(`/beneficiarios/${documento}/acudientes`),
        api(`/beneficiarios/${documento}/cursos`),
      ])
      setFicha(f)
      setHistorial(h)
      setAcudientes(a)
      setCursos(c)
      setError('')
    } catch (e) {
      setError(e.message)
    }
  }, [documento])

  useEffect(() => {
    cargar()
  }, [cargar])

  function abrirCambio() {
    setNuevo('')
    setObs('')
    setMensaje('')
    setDialogo(true)
  }

  async function aplicar(e) {
    e.preventDefault()
    setMensaje('')
    setEnviando(true)
    try {
      await api(`/beneficiarios/${documento}/estado`, {
        method: 'PATCH',
        body: { estado: nuevo, observaciones: obs.trim() || null },
      })
      setDialogo(false)
      await cargar()
      recargarResumen()
    } catch (err) {
      setMensaje(err.message)
    } finally {
      setEnviando(false)
    }
  }

  if (!ficha) {
    return (
      <>
        <Link to="/beneficiarios" className="volver">← Beneficiarios</Link>
        {error ? <div className="alerta" role="alert">{error}</div> : <div className="glass esqueleto" style={{ height: 180 }} />}
      </>
    )
  }

  const barrio = cat?.barrios.find((b) => b.id === ficha.id_barrio)
  const programas = (ficha.programas ?? []).map((p) => p.nombre).join(', ')
  const permitidas = TRANSICIONES[ficha.estado || 'aspirante']
  const anios = edad(ficha.fecha_nacimiento)
  const menor = anios !== null && anios < 18
  const desde = historial[0]?.fecha_estado

  // Por que no se puede pasar a un estado (las mismas reglas que valida el backend)
  const bloqueo = (s) => {
    if (s === 'admitido' && menor && acudientes.length === 0)
      return { texto: 'Es menor de edad: primero vincula un acudiente.', ir: () => { setDialogo(false); vincular() }, accion: 'Vincular acudiente' }
    if (s === 'matriculado' && cursos.length === 0)
      return { texto: 'Primero debe estar inscrito en al menos un curso.', a: '/cursos', accion: 'Ir a cursos' }
    return null
  }

  return (
    <>
      <Link to="/beneficiarios" className="volver">← Beneficiarios</Link>

      <section className="glass ficha-heroe aparecer">
        <div className="heroe-identidad">
          <Avatar nombres={ficha.nombres} apellidos={ficha.apellidos} grande />
          <div>
            <div className="heroe-titulo">
              <Titulo>{ficha.nombres} {ficha.apellidos}</Titulo>
              <Estado valor={ficha.estado} />
            </div>
            <p className="tenue">
              {ficha.tipo_identificacion} {ficha.numero_identificacion}
              {anios !== null && ` · ${anios} años${menor ? ' (menor de edad)' : ''}`}
            </p>
          </div>
        </div>
        <div className="acciones">
          <Link to={`/beneficiarios/${documento}/editar`} className="btn-suave">
            <Icono nombre="settings" /> Editar datos
          </Link>
          {permitidas.length > 0 && (
            <button className="btn" onClick={abrirCambio}>
              <Icono nombre="refresh" /> Cambiar estado
            </button>
          )}
        </div>
        <ul className="heroe-datos">
          <li><span>Programa</span><strong>{programas || 'Sin programa'}</strong></li>
          <li><span>Grado</span><strong>{ficha.grado || '—'}</strong></li>
          <li>
            <span>Institución</span>
            <strong>
              {ficha.id_institucion ? (
                <Link to={`/colegios/${ficha.id_institucion}`} className="enlace-dato">{nombreDe(cat?.instituciones, ficha.id_institucion)}</Link>
              ) : '—'}
            </strong>
          </li>
          <li><span>Acudientes</span><strong>{acudientes.length}</strong></li>
          <li><span>Cursos</span><strong>{cursos.length}</strong></li>
          <li><span>En este estado desde</span><strong>{fecha(desde)}</strong></li>
        </ul>
      </section>

      <SiguientePaso
        ficha={ficha} acudientes={acudientes} cursos={cursos} menor={menor}
        onCambiarEstado={abrirCambio} irA={irA} vincular={vincular}
        matricular={() => setMatriculando(true)}
      />

      <Pestanas
        activa={pestana}
        onCambio={irA}
        items={[
          { id: 'resumen', titulo: 'Datos', icono: 'users' },
          { id: 'acudientes', titulo: 'Acudientes', icono: 'userPlus', cuenta: acudientes.length },
          { id: 'cursos', titulo: 'Cursos', icono: 'book', cuenta: cursos.length },
          { id: 'historial', titulo: 'Historial', icono: 'calendar', cuenta: historial.length },
        ]}
      />

      <div className="pestana-contenido" key={pestana}>
        {pestana === 'resumen' && (
          <div className="ficha-rejilla">
            <section className="glass seccion">
              <h2>Datos personales</h2>
              <div className="datos">
                <Dato etiqueta="Programa" valor={programas} />
                <Dato etiqueta="Fecha de nacimiento" valor={fecha(ficha.fecha_nacimiento)} />
                <Dato etiqueta="Grado" valor={ficha.grado} />
                <Dato etiqueta="Institución" valor={nombreDe(cat?.instituciones, ficha.id_institucion)} />
                <Dato etiqueta="Subgrupo" valor={ficha.subgrupo} />
                <Dato etiqueta="EPS" valor={nombreDe(cat?.eps, ficha.id_eps)} />
                <Dato etiqueta="Religión" valor={nombreDe(cat?.religiones, ficha.id_religion)} />
                <Dato etiqueta="Bautizado" valor={sn(ficha.bautizado)} />
                <Dato etiqueta="Primera comunión" valor={sn(ficha.primera_comunion)} />
                <div className="dato ancho dato-preceptor">
                  <span>Preceptor</span>
                  {ficha.preceptor ? (
                    <strong>
                      <Link to={`/profesores/${ficha.preceptor.numero_identificacion}`} className="enlace-dato">
                        {ficha.preceptor.nombres} {ficha.preceptor.apellidos}
                      </Link>
                      <small className="tenue"> · desde {fecha(ficha.preceptor.desde)}</small>
                    </strong>
                  ) : (
                    <strong className="tenue">Sin preceptor</strong>
                  )}
                  <span className="dato-acciones">
                    <button className="btn-suave" onClick={() => setEligiendoPreceptor(true)}>
                      {ficha.preceptor ? 'Cambiar' : 'Asignar preceptor'}
                    </button>
                    {ficha.preceptor && (
                      quitandoPreceptor ? (
                        <>
                          <button
                            className="btn-suave peligro"
                            onClick={async () => {
                              await api(`/profesores/${ficha.preceptor.numero_identificacion}/preceptuados/${documento}`, { method: 'DELETE' })
                              setQuitandoPreceptor(false)
                              cargar()
                            }}
                          >Sí, quitar</button>
                          <button className="btn-suave" onClick={() => setQuitandoPreceptor(false)}>No</button>
                        </>
                      ) : (
                        <button className="btn-suave" onClick={() => setQuitandoPreceptor(true)}>Quitar</button>
                      )
                    )}
                  </span>
                </div>
              </div>
            </section>
            <section className="glass seccion">
              <h2>Contacto y ubicación</h2>
              <div className="datos">
                <Dato etiqueta="Teléfono" valor={ficha.telefono} />
                <Dato etiqueta="Correo" valor={ficha.correo} />
                <Dato etiqueta="Dirección" valor={ficha.direccion} />
                <Dato
                  etiqueta="Localidad"
                  valor={barrio?.localidad ? nombreDe(cat?.localidades, barrio.localidad) : null}
                />
                <Dato etiqueta="Barrio" valor={barrio?.nombre} />
                <Dato etiqueta="Estrato" valor={ficha.estrato_socioeconomico} />
                <Dato etiqueta="Autoriza tratamiento de datos" valor={sn(ficha.autoriza_tratamiento_datos)} />
              </div>
            </section>
            <section className="glass seccion">
              <h2>Documentos</h2>
              <div className="documentos">
                {[['Foto', ficha.foto_url], ['Boletín', ficha.boletin_url]].map(([n, url]) =>
                  url ? (
                    <a key={n} href={url} target="_blank" rel="noreferrer" className="documento">
                      <Icono nombre="arrow" /> {n} <span className="tenue pequeno">Abrir en Drive</span>
                    </a>
                  ) : (
                    <span key={n} className="documento vacio-doc">{n} <span className="tenue pequeno">No adjuntado</span></span>
                  ),
                )}
              </div>
            </section>
            <section className="glass seccion">
              <h2>Observaciones</h2>
              <p className={ficha.observaciones ? 'texto-largo' : 'tenue'}>{ficha.observaciones || 'Sin observaciones.'}</p>
            </section>
          </div>
        )}

        {pestana === 'acudientes' && (
          <Acudientes
            documento={documento}
            beneficiario={ficha}
            lista={acudientes}
            onCambio={cargar}
            menor={menor}
            abrirVincular={params.get('vincular') === '1'}
            onVincularAbierto={() => irA('acudientes')}
          />
        )}

        {pestana === 'cursos' && (
          <CursosDeBeneficiario cursos={cursos} estado={ficha.estado} onMatricular={() => setMatriculando(true)} />
        )}

      {eligiendoPreceptor && (
        <ElegirPreceptor
          titulo={ficha.preceptor ? 'Cambiar preceptor' : 'Asignar preceptor'}
          descripcion={
            ficha.preceptor
              ? `Hoy lo acompaña ${ficha.preceptor.nombres} ${ficha.preceptor.apellidos}; ese acompañamiento termina hoy y queda en el historial.`
              : 'Solo aparecen los profesores activos marcados como preceptores.'
          }
          onCerrar={() => setEligiendoPreceptor(false)}
          onElegir={async (doc) => {
            await api(`/profesores/${doc}/preceptuados`, {
              method: 'POST',
              body: { numero_identificacion_persona: documento },
            })
            setEligiendoPreceptor(false)
            cargar()
          }}
        />
      )}

      <MatricularCursos
        abierto={matriculando}
        documento={documento}
        onCerrar={() => setMatriculando(false)}
        onCambio={() => {
          cargar()
          recargarResumen()
        }}
      />

        {pestana === 'historial' && (
          <section className="glass seccion">
            <div className="seccion-titulo">
              <div>
                <h2>Historial de estados</h2>
                <p className="tenue pequeno">Cada cambio queda registrado con su fecha y observaciones.</p>
              </div>
              {permitidas.length > 0 && (
                <button className="btn-suave" onClick={abrirCambio}><Icono nombre="refresh" /> Cambiar estado</button>
              )}
            </div>
            <ul className="linea">
              {historial.map((h, i) => (
                <li key={i}>
                  <Estado valor={h.estado} />
                  <span className="tenue">{fecha(h.fecha_estado)}</span>
                  {h.observaciones && <em>{h.observaciones}</em>}
                </li>
              ))}
              {historial.length === 0 && <li className="tenue">Sin historial de estados.</li>}
            </ul>
          </section>
        )}
      </div>

      <Dialogo
        abierto={dialogo}
        titulo="Cambiar estado"
        descripcion={`Estado actual: ${ETIQUETAS[ficha.estado] ?? 'Sin estado'}. Elige el nuevo estado.`}
        onCerrar={() => setDialogo(false)}
      >
        <form className="dialogo-form" onSubmit={aplicar}>
          <div className="opciones-estado" role="radiogroup">
            {permitidas.map((s) => {
              const b = bloqueo(s)
              return (
                <div key={s} className={`opcion-estado-caja${b ? ' bloqueada' : ''}`}>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={nuevo === s}
                    aria-disabled={!!b}
                    disabled={!!b}
                    className={`opcion-estado e-${s}${nuevo === s ? ' activa' : ''}`}
                    onClick={() => setNuevo(s)}
                  >
                    <span className="leyenda-punto" />
                    <span>
                      <strong>{ETIQUETAS[s]}</strong>
                      <span className="tenue pequeno">{b ? b.texto : DESCRIPCION_ESTADO[s]}</span>
                    </span>
                    {b ? <Icono nombre="alert" /> : nuevo === s && <Icono nombre="check" />}
                  </button>
                  {b && (b.a ? (
                    <Link to={b.a} className="opcion-estado-accion">{b.accion} <Icono nombre="arrow" /></Link>
                  ) : (
                    <button type="button" className="opcion-estado-accion" onClick={b.ir}>{b.accion} <Icono nombre="arrow" /></button>
                  ))}
                </div>
              )
            })}
          </div>
          <label>
            Observaciones (opcional)
            <textarea rows="3" value={obs} onChange={(e) => setObs(e.target.value)} maxLength={500} placeholder="Motivo del cambio" />
          </label>
          {mensaje && <div className="alerta" role="alert">{mensaje}</div>}
          <div className="form-pie">
            <button type="button" className="btn-suave" onClick={() => setDialogo(false)}>Cancelar</button>
            <button className="btn" disabled={enviando || !nuevo}>{enviando ? 'Guardando…' : 'Confirmar cambio'}</button>
          </div>
        </form>
      </Dialogo>
    </>
  )
}
