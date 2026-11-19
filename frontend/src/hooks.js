import { useEffect, useRef, useState } from 'react'

const sinMovimiento = () =>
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
