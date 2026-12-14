import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth'
import { useResumen } from '../resumen'
import { hace } from '../util'
import { Icono } from './Iconos'

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`

// Arma las notificaciones a partir del resumen. Cada una tiene una "firma":
// si la firma cambia (por ejemplo, llega otra inscripcion), vuelve a quedar sin leer.
function armar(r) {
  if (!r) return { tareas: [], recientes: [] }
  const cuenta = (lista, clave) => lista.find((e) => e.clave === clave)?.total ?? 0
  const revision = cuenta(r.inscripciones_por_estado, 'revision')
  const error = cuenta(r.inscripciones_por_estado, 'error')
  const aspirantes = cuenta(r.por_estado, 'aspirante')
  const admitidos = cuenta(r.por_estado, 'admitido')
  const tareas = []
  if (revision)
    tareas.push({
      id: 'revision', firma: `revision:${revision}`, tono: 'ambar', icono: 'alert', a: '/inscripciones?estado=revision',
      titulo: plural(revision, 'inscripción necesita revisión', 'inscripciones necesitan revisión'),
      texto: 'Toda respuesta nueva pasa por revisión; revísalas y márcalas como atendidas.',
    })
  if (error)
    tareas.push({
      id: 'error', firma: `error:${error}`, tono: 'rojo', icono: 'alert', a: '/inscripciones?estado=error',
      titulo: plural(error, 'inscripción con error', 'inscripciones con error'),
      texto: 'No se pudieron procesar; revísalas y descártalas.',
    })
  if (r.beneficiarios_en_revision)
    tareas.push({
      id: 'beneficiarios-revision', firma: `beneficiarios-revision:${r.beneficiarios_en_revision}`, tono: 'ambar', icono: 'alert',
      a: '/beneficiarios?estado=revision',
      titulo: plural(r.beneficiarios_en_revision, 'beneficiario en revisión', 'beneficiarios en revisión'),
      texto: 'Sin programa, datos que no cuadran, menores sin acudiente o matriculados sin cursos.',
    })
  if (aspirantes)
    tareas.push({
      id: 'aspirantes', firma: `aspirantes:${aspirantes}`, tono: 'acento', icono: 'sparkle', a: '/beneficiarios?estado=aspirante',
      titulo: plural(aspirantes, 'aspirante espera', 'aspirantes esperan') + ' decisión de admisión',
      texto: 'Admítelos o márcalos como no admitidos desde su ficha.',
    })
  if (admitidos)
    tareas.push({
      id: 'admitidos', firma: `admitidos:${admitidos}`, tono: 'teal', icono: 'graduation', a: '/beneficiarios?estado=admitido',
      titulo: plural(admitidos, 'admitido listo', 'admitidos listos') + ' para matricular',
      texto: 'Matricúlalos en los cursos de su programa.',
    })
  const recientes = r.ultimas_inscripciones.map((i) => ({
    id: `ins-${i.id}`, firma: `ins-${i.id}:${i.estado}`, tono: i.estado === 'procesada' ? 'verde' : i.estado === 'revision' ? 'ambar' : i.estado === 'error' ? 'rojo' : 'gris',
    icono: 'inbox', a: `/inscripciones/${i.id}`, fecha: i.fecha,
    titulo: i.nombre ? `Nueva inscripción: ${i.nombre}` : `Inscripción #${i.id}`,
    texto: { procesada: 'Se registró como aspirante.', revision: 'Quedó en revisión.', error: 'No se pudo procesar.', duplicada: 'Documento repetido: no se importó.', descartada: 'Descartada.' }[i.estado] ?? '',
  }))
  return { tareas, recientes }
}

export default function Notificaciones() {
  const { user } = useAuth()
  const { resumen } = useResumen()
  const navegar = useNavigate()
  const [abierto, setAbierto] = useState(false)
  const caja = useRef(null)
  const clave = `mv:notificaciones-vistas:${user.numero_identificacion}`
  const [vistas, setVistas] = useState(() => {
    try { return new Set(JSON.parse(localStorage.getItem(clave) || '[]')) } catch { return new Set() }
  })

  const { tareas, recientes } = useMemo(() => armar(resumen), [resumen])
  const todas = useMemo(() => [...tareas, ...recientes], [tareas, recientes])
  const sinLeer = todas.filter((n) => !vistas.has(n.firma)).length

  const guardar = useCallback((conjunto) => {
    setVistas(conjunto)
    try { localStorage.setItem(clave, JSON.stringify([...conjunto].slice(-200))) } catch { /* sin almacenamiento */ }
  }, [clave])

  const marcarTodas = () => guardar(new Set([...vistas, ...todas.map((n) => n.firma)]))

  useEffect(() => {
    if (!abierto) return
    const fuera = (e) => caja.current && !caja.current.contains(e.target) && setAbierto(false)
    const tecla = (e) => e.key === 'Escape' && setAbierto(false)
    document.addEventListener('mousedown', fuera)
    document.addEventListener('keydown', tecla)
    return () => {
      document.removeEventListener('mousedown', fuera)
      document.removeEventListener('keydown', tecla)
    }
  }, [abierto])

  function abrir(n) {
    guardar(new Set([...vistas, n.firma]))
    setAbierto(false)
    navegar(n.a)
  }

  const Item = ({ n }) => (
    <li>
      <button className={`notificacion${vistas.has(n.firma) ? '' : ' nueva'}`} onClick={() => abrir(n)}>
        <span className={`notificacion-icono t-${n.tono}`}><Icono nombre={n.icono} /></span>
        <span className="notificacion-texto">
          <strong>{n.titulo}</strong>
          {n.texto && <span>{n.texto}</span>}
          {n.fecha && <em>{hace(n.fecha)}</em>}
        </span>
        {!vistas.has(n.firma) && <span className="notificacion-punto" aria-label="Sin leer" />}
      </button>
    </li>
  )

  return (
    <div className="emergente-caja" ref={caja}>
      <button
        className="btn-redondo"
        onClick={() => setAbierto(!abierto)}
        aria-expanded={abierto}
        title={sinLeer ? `${sinLeer} notificaciones sin leer` : 'Notificaciones'}
      >
        <Icono nombre="bell" />
        {sinLeer > 0 && <span className="contador-campana">{sinLeer > 9 ? '9+' : sinLeer}</span>}
      </button>
      {abierto && (
        <div className="emergente glass notificaciones" role="dialog" aria-label="Notificaciones">
          <div className="notificaciones-cab">
            <div>
              <strong>Notificaciones</strong>
              <span>{sinLeer ? `${sinLeer} sin leer` : 'Estás al día'}</span>
            </div>
            {sinLeer > 0 && <button className="enlace-boton" onClick={marcarTodas}>Marcar como leídas</button>}
          </div>
          <div className="notificaciones-cuerpo">
            {tareas.length > 0 && (
              <>
                <span className="emergente-titulo">Requiere atención</span>
                <ul>{tareas.map((n) => <Item key={n.id} n={n} />)}</ul>
              </>
            )}
            {recientes.length > 0 && (
              <>
                <span className="emergente-titulo">Recientes</span>
                <ul>{recientes.map((n) => <Item key={n.id} n={n} />)}</ul>
              </>
            )}
            {todas.length === 0 && (
              <div className="notificaciones-vacio">
                <span className="vacio-icono"><Icono nombre="check" /></span>
                <strong>Todo al día</strong>
                <span>No hay nada pendiente por ahora.</span>
              </div>
            )}
          </div>
          <button className="notificaciones-pie" onClick={() => { setAbierto(false); navegar('/inscripciones') }}>
            Ver todas las inscripciones <Icono nombre="arrow" />
          </button>
        </div>
      )}
    </div>
  )
}
