import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'

export const sinMovimiento = () =>
  document.documentElement.dataset.movimiento === 'reducido' ||
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// Cuenta animada de 0 (o del valor anterior) hasta el valor
export function useContador(valor, duracion = 900) {
  const [mostrado, setMostrado] = useState(0)
  const anterior = useRef(0)

  useEffect(() => {
    if (valor == null) return
    const desde = anterior.current
    anterior.current = valor
    if (sinMovimiento() || desde === valor) {
      setMostrado(valor)
      return
    }
    let cuadro
    const inicio = performance.now()
    const paso = (ahora) => {
      const t = Math.min(1, (ahora - inicio) / duracion)
      const suave = 1 - Math.pow(1 - t, 3)
      setMostrado(Math.round(desde + (valor - desde) * suave))
      if (t < 1) cuadro = requestAnimationFrame(paso)
    }
    cuadro = requestAnimationFrame(paso)
    return () => cancelAnimationFrame(cuadro)
  }, [valor, duracion])

  return mostrado
}

// Reflejo de luz que sigue al cursor (efecto "liquid glass")
export function seguirCursor(e) {
  const caja = e.currentTarget.getBoundingClientRect()
  e.currentTarget.style.setProperty('--mx', `${e.clientX - caja.left}px`)
  e.currentTarget.style.setProperty('--my', `${e.clientY - caja.top}px`)
}

// Indicador que se desliza hasta el elemento activo de un grupo (pestanas, menu...).
// El borde que va adelante llega primero y el de atras lo alcanza, como una gota.
// Uso: const ref = useIndicador(selectorActivo, [dependencias], { vertical })
// y dentro del contenedor: <span className="indicador" aria-hidden="true" />
const LIDER = '0.36s cubic-bezier(0.215, 0.61, 0.355, 1)'
const SEGUIDOR = '0.55s cubic-bezier(0.645, 0.045, 0.355, 1)'
const CRUCE = '0.45s cubic-bezier(0.645, 0.045, 0.355, 1)'

export function useIndicador(selector, deps = [], { vertical = false } = {}) {
  const ref = useRef(null)
  const previo = useRef(null)

  useLayoutEffect(() => {
    const caja = ref.current
    if (!caja) return
    const indicador = caja.querySelector(':scope > .indicador')
    if (!indicador) return

    const medir = (animar) => {
      const activo = caja.querySelector(selector)
      if (!activo) {
        indicador.classList.remove('listo')
        previo.current = null
        return
      }
      const c = caja.getBoundingClientRect()
      const a = activo.getBoundingClientRect()
      const izq = a.left - c.left - caja.clientLeft + caja.scrollLeft
      const arr = a.top - c.top - caja.clientTop + caja.scrollTop
      const pos = {
        left: izq,
        top: arr,
        right: caja.clientWidth - izq - a.width,
        bottom: caja.clientHeight - arr - a.height,
      }
      const antes = previo.current
      const igual = antes && ['left', 'top', 'right', 'bottom'].every((k) => Math.abs(antes[k] - pos[k]) < 0.5)
      if (igual && indicador.classList.contains('listo')) return
      const s = indicador.style
      if (!antes || !animar || sinMovimiento()) {
        s.transition = 'none'
      } else {
        const adelante = vertical ? pos.top > antes.top : pos.left > antes.left
        const [ini, fin, c1, c2] = vertical ? ['top', 'bottom', 'left', 'right'] : ['left', 'right', 'top', 'bottom']
        const t = {
          [ini]: adelante ? SEGUIDOR : LIDER,
          [fin]: adelante ? LIDER : SEGUIDOR,
          [c1]: CRUCE,
          [c2]: CRUCE,
        }
        s.transition = `${Object.entries(t).map(([k, v]) => `${k} ${v}`).join(', ')}, opacity 0.25s`
      }
      for (const k of ['left', 'top', 'right', 'bottom']) s[k] = `${pos[k]}px`
      const color = getComputedStyle(activo).getPropertyValue('--color').trim()
      s.setProperty('--color-ind', color || 'var(--verde)')
      indicador.classList.add('listo')
      previo.current = pos
    }

    medir(true)
    // Si cambian los tamanos (fuentes, contadores, menu compacto) se recoloca sin animar
    const observador = new ResizeObserver(() => medir(false))
    observador.observe(caja)
    for (const hijo of caja.children) observador.observe(hijo)
    return () => observador.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  return ref
}

// Las coordenadas del cursor quedan en --gx / --gy del panel bajo el cursor,
// para el reflejo de luz que lo sigue (ver "Brillo que sigue al cursor" en shell.css)
export function useBrilloCursor() {
  useEffect(() => {
    let cuadro = 0
    let ultimo = null
    const mover = (e) => {
      ultimo = e
      if (cuadro) return
      cuadro = requestAnimationFrame(() => {
        cuadro = 0
        const panel = ultimo.target?.closest?.('.contenido .glass')
        if (!panel) return
        const r = panel.getBoundingClientRect()
        panel.style.setProperty('--gx', `${ultimo.clientX - r.left}px`)
        panel.style.setProperty('--gy', `${ultimo.clientY - r.top}px`)
      })
    }
    document.addEventListener('pointermove', mover, { passive: true })
    return () => {
      document.removeEventListener('pointermove', mover)
      cancelAnimationFrame(cuadro)
    }
  }, [])
}

// Cambia el tema con un circulo que se expande desde el boton pulsado.
// `aplicar` debe actualizar el estado; se ejecuta dentro de la transicion.
export function transicionTema(evento, aplicar) {
  const raiz = document.documentElement
  if (!document.startViewTransition || sinMovimiento()) {
    aplicar()
    return
  }
  const caja = evento?.currentTarget?.getBoundingClientRect?.()
  const x = caja ? caja.left + caja.width / 2 : innerWidth / 2
  const y = caja ? caja.top + caja.height / 2 : 0
  const radio = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
  const transicion = document.startViewTransition(() => flushSync(aplicar))
  transicion.ready
    .then(() =>
      raiz.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radio}px at ${x}px ${y}px)`] },
        { duration: 450, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', pseudoElement: '::view-transition-new(root)' },
      ),
    )
    .catch(() => {})
}
