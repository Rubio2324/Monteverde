import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth'
import { transicionTema, useBrilloCursor, useIndicador } from '../hooks'
import { NOMBRES_RUTA, modulosDe } from '../modulos'
import { usePreferencias } from '../preferencias'
import { useResumen } from '../resumen'
import { Icono, Logo } from './Iconos'
import Notificaciones from './Notificaciones'

const GRUPOS = ['Gestion', 'Control']
const TITULOS_GRUPO = { Gestion: 'Gestión', Control: 'Control' }

// Cierra un menu emergente al hacer clic fuera o al pulsar Escape
function useEmergente() {
  const [abierto, setAbierto] = useState(false)
  const ref = useRef(null)
  useEffect(() => {
    if (!abierto) return
    const fuera = (e) => ref.current && !ref.current.contains(e.target) && setAbierto(false)
    const tecla = (e) => e.key === 'Escape' && setAbierto(false)
    document.addEventListener('mousedown', fuera)
    document.addEventListener('keydown', tecla)
    return () => {
      document.removeEventListener('mousedown', fuera)
      document.removeEventListener('keydown', tecla)
    }
  }, [abierto])
  return { abierto, setAbierto, ref }
}

function iniciales(user) {
  return `${user.nombres?.[0] ?? ''}${user.apellidos?.[0] ?? ''}`.toUpperCase()
}

function Migas() {
  const { pathname } = useLocation()
  const partes = pathname.split('/').filter(Boolean)
  return (
    <nav className="migas" aria-label="Ubicación">
      <Link to="/">Inicio</Link>
      {partes.map((p, i) => {
        const ruta = '/' + partes.slice(0, i + 1).join('/')
        const nombre = NOMBRES_RUTA[p] ?? (i > 0 ? 'Detalle' : p)
        const ultima = i === partes.length - 1
        return (
          <span key={ruta}>
            <span className="migas-sep">/</span>
            {ultima ? <strong>{nombre}</strong> : <Link to={ruta}>{nombre}</Link>}
          </span>
        )
      })}
    </nav>
  )
}

function AccionesRapidas() {
  const { abierto, setAbierto, ref } = useEmergente()
  const navegar = useNavigate()
  const ir = (ruta) => {
    setAbierto(false)
    navegar(ruta)
  }
  return (
    <div className="emergente-caja" ref={ref}>
      <button
        className="btn-redondo acento"
        onClick={() => setAbierto(!abierto)}
        aria-expanded={abierto}
        title="Acciones rápidas"
      >
        <Icono nombre="plus" />
      </button>
      {abierto && (
        <div className="emergente glass" role="menu">
          <span className="emergente-titulo">Crear</span>
          <button role="menuitem" onClick={() => ir('/beneficiarios/nuevo')}>
            <Icono nombre="userPlus" /> Nuevo beneficiario
          </button>
          <button role="menuitem" onClick={() => ir('/cursos/nuevo')}>
            <Icono nombre="book" /> Nuevo curso
          </button>
          <span className="emergente-titulo">Ir a</span>
          <button role="menuitem" onClick={() => ir('/inscripciones')}>
            <Icono nombre="inbox" /> Revisar inscripciones
          </button>
          <button role="menuitem" onClick={() => ir('/guia')}>
            <Icono nombre="compass" /> Guía del sistema
          </button>
        </div>
      )}
    </div>
  )
}

function MenuUsuario({ user, salir, compacto }) {
  const { abierto, setAbierto, ref } = useEmergente()
  const navegar = useNavigate()
  return (
    <div className="lateral-usuario emergente-caja" ref={ref}>
      <button className="usuario-boton" onClick={() => setAbierto(!abierto)} aria-expanded={abierto}>
        <span className="avatar">{iniciales(user)}</span>
        {!compacto && (
          <span className="usuario-texto">
            <strong>{user.nombres} {user.apellidos}</strong>
            <span>{user.roles.join(' · ')}</span>
          </span>
        )}
      </button>
      {abierto && (
        <div className="emergente glass arriba" role="menu">
          <button role="menuitem" onClick={() => { setAbierto(false); navegar('/preferencias') }}>
            <Icono nombre="settings" /> Preferencias
          </button>
          <button role="menuitem" onClick={() => { setAbierto(false); navegar('/guia') }}>
            <Icono nombre="compass" /> Guía del sistema
          </button>
          <hr />
          <button role="menuitem" className="peligro" onClick={salir}>
            <Icono nombre="logout" /> Cerrar sesión
          </button>
        </div>
      )}
    </div>
  )
}

export default function Layout() {
  const { user, salir } = useAuth()
  const { pref, cambiar, tema } = usePreferencias()
  const { resumen } = useResumen()
  const location = useLocation()
  const navegar = useNavigate()
  const [menuMovil, setMenuMovil] = useState(false)
  const [busqueda, setBusqueda] = useState('')
  const buscador = useRef(null)
  const modulos = modulosDe(user.roles)
  const compacto = pref.menuCompacto
  const pendientes = resumen?.pendientes ?? 0
  const enRevision = resumen?.beneficiarios_en_revision ?? 0
  const porRevisar = pendientes + enRevision
  const destinoRevision = pendientes > 0 ? '/inscripciones?estado=revision' : '/beneficiarios?estado=revision'
  const nav = useIndicador('a.active', [location.pathname, compacto, porRevisar > 0], { vertical: true })
  useBrilloCursor()
  let k = 0 // orden de entrada de los enlaces del menu

  // En el celular el menu se cierra al cambiar de pagina
  useEffect(() => setMenuMovil(false), [location.pathname])

  // Ctrl + K enfoca el buscador
  useEffect(() => {
    const atajo = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        buscador.current?.focus()
      }
    }
    window.addEventListener('keydown', atajo)
    return () => window.removeEventListener('keydown', atajo)
  }, [])

  function buscar(e) {
    e.preventDefault()
    const q = busqueda.trim()
    navegar(q ? `/beneficiarios?q=${encodeURIComponent(q)}` : '/beneficiarios')
    buscador.current?.blur()
  }

  const contador = (m) => (m.contador === 'pendientes' ? pendientes : m.contador === 'revision' ? enRevision : 0)

  return (
    <div className={`shell${compacto ? ' compacto' : ''}${menuMovil ? ' menu-abierto' : ''}`}>
      <div className="velo" onClick={() => setMenuMovil(false)} />
      <aside className="lateral glass">
        <div className="lateral-marca">
          <Link to="/" className="marca-enlace" title="Inicio">
            <Logo tamano={40} />
            {!compacto && (
              <span className="marca-texto">
                <strong>Monte Verde</strong>
                <span>Centro cultural y deportivo</span>
              </span>
            )}
          </Link>
          <button
            className="btn-icono sin-borde solo-escritorio"
            onClick={() => cambiar({ menuCompacto: !compacto })}
            title={compacto ? 'Expandir menú' : 'Contraer menú'}
          >
            <Icono nombre="panel" />
          </button>
          <button className="btn-icono sin-borde solo-movil" onClick={() => setMenuMovil(false)} title="Cerrar menú">
            <Icono nombre="close" />
          </button>
        </div>

        <nav className="lateral-nav con-indicador" ref={nav}>
          <span className="indicador" aria-hidden="true" />
          <NavLink to="/" end title="Inicio" style={{ '--k': k++ }}>
            <Icono nombre="home" />
            <span className="nav-texto">Inicio</span>
          </NavLink>
          {GRUPOS.map((g) => {
            const items = modulos.filter((m) => m.grupo === g)
            if (!items.length) return null
            return (
              <div key={g} className="grupo">
                <span className="grupo-titulo" style={{ '--k': k++ }}>{TITULOS_GRUPO[g]}</span>
                {items.map((m) => (
                  <NavLink key={m.ruta} to={m.ruta} title={m.titulo} style={{ '--k': k++ }}>
                    <Icono nombre={m.icono} />
                    <span className="nav-texto">{m.titulo}</span>
                    {contador(m) > 0 && <span className="contador">{contador(m)}</span>}
                  </NavLink>
                ))}
              </div>
            )
          })}
          <div className="grupo">
            <span className="grupo-titulo" style={{ '--k': k++ }}>Cuenta</span>
            <NavLink to="/preferencias" title="Preferencias" style={{ '--k': k++ }}>
              <Icono nombre="settings" />
              <span className="nav-texto">Preferencias</span>
            </NavLink>
            <NavLink to="/guia" title="Guía del sistema" style={{ '--k': k++ }}>
              <Icono nombre="compass" />
              <span className="nav-texto">Guía del sistema</span>
            </NavLink>
          </div>
        </nav>

        {porRevisar > 0 && !compacto && (
          // Toda la tarjeta es clicable: lleva a lo primero por revisar (cada fila lleva a la suya)
          <div
            className="lateral-aviso"
            role="link"
            tabIndex={0}
            title="Ver lo que está por revisar"
            onClick={() => navegar(destinoRevision)}
            onKeyDown={(e) => e.key === 'Enter' && navegar(destinoRevision)}
          >
            <span className="lateral-aviso-titulo">Por revisar</span>
            <strong>{porRevisar}</strong>
            {pendientes > 0 && (
              <Link to="/inscripciones?estado=revision" className="lateral-aviso-fila" onClick={(e) => e.stopPropagation()}>
                {pendientes} {pendientes === 1 ? 'inscripción' : 'inscripciones'} <Icono nombre="arrow" />
              </Link>
            )}
            {enRevision > 0 && (
              <Link to="/beneficiarios?estado=revision" className="lateral-aviso-fila" onClick={(e) => e.stopPropagation()}>
                {enRevision} {enRevision === 1 ? 'beneficiario en revisión' : 'beneficiarios en revisión'} <Icono nombre="arrow" />
              </Link>
            )}
          </div>
        )}

        <MenuUsuario user={user} salir={salir} compacto={compacto} />
      </aside>

      <div className="principal">
        <header className="superior">
          <button className="btn-icono solo-movil" onClick={() => setMenuMovil(true)} title="Abrir menú">
            <Icono nombre="menu" />
          </button>
          <Migas />
          <form className="buscador" onSubmit={buscar} role="search">
            <Icono nombre="search" />
            <input
              ref={buscador}
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar beneficiario por nombre o documento"
              aria-label="Buscar beneficiario"
            />
            <kbd>Ctrl K</kbd>
          </form>
          <div className="superior-acciones">
            <AccionesRapidas />
            <button
              className="btn-redondo"
              onClick={(e) => transicionTema(e, () => cambiar({ tema: tema === 'oscuro' ? 'claro' : 'oscuro' }))}
              title={tema === 'oscuro' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
            >
              <Icono nombre={tema === 'oscuro' ? 'sun' : 'moon'} />
            </button>
            <Notificaciones />
          </div>
        </header>

        <main className="contenido">
          <div className="pagina" key={location.pathname}>
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}

