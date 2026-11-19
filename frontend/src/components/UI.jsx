import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { Icono } from './Iconos'

// Pestanas: [{ id, titulo, icono?, cuenta? }]
export function Pestanas({ items, activa, onCambio }) {
  return (
    <div className="pestanas" role="tablist">
      {items.map((p) => (
        <button
          key={p.id}
          role="tab"
          aria-selected={activa === p.id}
          className={activa === p.id ? 'activa' : ''}
          onClick={() => onCambio(p.id)}
        >
          {p.icono && <Icono nombre={p.icono} />}
          {p.titulo}
          {p.cuenta !== undefined && <span className="pestana-cuenta">{p.cuenta}</span>}
        </button>
      ))}
    </div>
  )
}

// Ventana de dialogo modal con cierre por Escape o clic afuera
export function Dialogo({ abierto, titulo, descripcion, onCerrar, children, ancho = 560 }) {
  const caja = useRef(null)
  useEffect(() => {
    if (!abierto) return
    const tecla = (e) => e.key === 'Escape' && onCerrar()
    document.addEventListener('keydown', tecla)
    const anterior = document.activeElement
    caja.current?.querySelector('input, select, textarea, button:not(.dialogo-cerrar)')?.focus()
    document.body.classList.add('sin-scroll')
    return () => {
      document.removeEventListener('keydown', tecla)
      document.body.classList.remove('sin-scroll')
      anterior?.focus?.()
    }
  }, [abierto, onCerrar])
  if (!abierto) return null
  return (
    <div className="dialogo-fondo" onMouseDown={(e) => e.target === e.currentTarget && onCerrar()}>
      <div className="dialogo glass" role="dialog" aria-modal="true" aria-label={titulo} ref={caja} style={{ maxWidth: ancho }}>
        <div className="dialogo-cab">
          <div>
            <h2>{titulo}</h2>
            {descripcion && <p className="tenue pequeno">{descripcion}</p>}
          </div>
          <button className="btn-icono sin-borde dialogo-cerrar" onClick={onCerrar} title="Cerrar">
            <Icono nombre="close" />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

// Filtros en forma de pildora: [{ valor, nombre, cuenta?, clase? }]
export function Pildoras({ opciones, valor, onCambio, etiqueta }) {
  return (
    <div className="pildoras" role="radiogroup" aria-label={etiqueta}>
      {opciones.map((o) => (
        <button
          key={o.valor}
          role="radio"
          aria-checked={valor === o.valor}
          className={`pildora${valor === o.valor ? ' activa' : ''}${o.clase ? ` ${o.clase}` : ''}`}
          onClick={() => onCambio(o.valor)}
        >
          {o.clase && <span className="pildora-punto" />}
          {o.nombre}
          {o.cuenta !== undefined && <span className="pildora-cuenta">{o.cuenta}</span>}
        </button>
      ))}
    </div>
  )
}

// Estado vacio que orienta sobre el siguiente paso
export function Vacio({ icono = 'inbox', titulo, texto, accion, a, onAccion }) {
  return (
    <div className="vacio-guia">
      <span className="vacio-icono"><Icono nombre={icono} /></span>
      <strong>{titulo}</strong>
      {texto && <p>{texto}</p>}
      {accion && a && <Link to={a} className="btn-suave">{accion}</Link>}
      {accion && onAccion && <button className="btn-suave" onClick={onAccion}>{accion}</button>}
    </div>
  )
}

// Aviso que guia al usuario sobre el siguiente paso
export function Aviso({ tono = 'info', icono = 'sparkle', titulo, children, accion }) {
  return (
    <div className={`aviso aviso-${tono} aparecer`}>
      <span className="aviso-icono"><Icono nombre={icono} /></span>
      <div className="aviso-texto">
        <strong>{titulo}</strong>
        {children && <span>{children}</span>}
      </div>
      {accion}
    </div>
  )
}

export function Avatar({ nombres = '', apellidos = '', grande }) {
  return (
    <span className={`avatar${grande ? ' xl' : ''}`}>
      {`${nombres[0] ?? ''}${apellidos[0] ?? ''}`.toUpperCase()}
    </span>
  )
}
