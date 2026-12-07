import { Children, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { useIndicador } from '../hooks'
import { Icono } from './Iconos'

// Titulo que sube letra por letra al abrir la pagina.
// Solo divide texto plano; si recibe otros elementos los muestra tal cual.
export function Titulo({ children, como: Etiqueta = 'h1', className = '' }) {
  const partes = Children.toArray(children)
  if (!partes.every((p) => typeof p === 'string' || typeof p === 'number')) {
    return <Etiqueta className={className}>{children}</Etiqueta>
  }
  const texto = partes.join('')
  let n = 0
  return (
    <Etiqueta className={`titulo-animado ${className}`.trim()} aria-label={texto} key={texto}>
      {texto.split(' ').map((palabra, i) => (
        <span key={i}>
          {i > 0 && ' '}
          <span className="palabra" aria-hidden="true">
            {[...palabra].map((letra, j) => (
              <span key={j} className="letra" style={{ '--c': Math.min(n++, 40) }}>{letra}</span>
            ))}
          </span>
        </span>
      ))}
    </Etiqueta>
  )
}

// Pestanas: [{ id, titulo, icono?, cuenta? }]
export function Pestanas({ items, activa, onCambio }) {
  const ref = useIndicador('[aria-selected="true"]', [activa, items.length])
  return (
    <div className="pestanas con-indicador" role="tablist" ref={ref}>
      <span className="indicador" aria-hidden="true" />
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
  // onCerrar suele ser una funcion nueva en cada render; se guarda en una ref
  // para que el efecto no se repita al escribir (eso devolvia el foco al primer campo)
  const cerrar = useRef(onCerrar)
  cerrar.current = onCerrar
  useEffect(() => {
    if (!abierto) return
    const tecla = (e) => e.key === 'Escape' && cerrar.current()
    document.addEventListener('keydown', tecla)
    const anterior = document.activeElement
    caja.current?.querySelector('input, select, textarea, button:not(.dialogo-cerrar)')?.focus()
    document.body.classList.add('sin-scroll')
    return () => {
      document.removeEventListener('keydown', tecla)
      document.body.classList.remove('sin-scroll')
      anterior?.focus?.()
    }
  }, [abierto])
  if (!abierto) return null
  // Se monta en <body>: dentro de un panel con efecto de vidrio quedaria recortado y sin poder bajar
  return createPortal(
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
    </div>,
    document.body,
  )
}

// Filtros en forma de pildora: [{ valor, nombre, cuenta?, clase? }]
export function Pildoras({ opciones, valor, onCambio, etiqueta }) {
  const ref = useIndicador('[aria-checked="true"]', [valor, opciones.length])
  return (
    <div className="pildoras con-indicador" role="radiogroup" aria-label={etiqueta} ref={ref}>
      <span className="indicador" aria-hidden="true" />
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
