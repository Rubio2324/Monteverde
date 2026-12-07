import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { useAuth } from './auth'

// Preferencias de apariencia de cada usuario, guardadas en este navegador
export const PREDETERMINADAS = {
  tema: 'oscuro', // oscuro | claro | sistema
  acento: 'verde', // verde | azul | violeta | ambar | coral
  vidrio: 'medio', // suave | medio | intenso
  fondo: 'paisaje', // paisaje | aurora | liso
  densidad: 'comoda', // comoda | compacta
  menuCompacto: false,
  reducirMovimiento: false,
  textoGrande: false,
}

const Contexto = createContext(null)
export const usePreferencias = () => useContext(Contexto)

const clave = (documento) => `mv:preferencias:${documento || 'anonimo'}`

function leer(documento) {
  try {
    const guardadas = JSON.parse(localStorage.getItem(clave(documento)) || '{}')
    return { ...PREDETERMINADAS, ...guardadas }
  } catch {
    return { ...PREDETERMINADAS }
  }
}

function temaEfectivo(tema) {
  if (tema !== 'sistema') return tema
  return window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'claro' : 'oscuro'
}

export function PreferenciasProvider({ children }) {
  const { user } = useAuth()
  const documento = user?.numero_identificacion
  const [pref, setPref] = useState(() => leer(documento))

  // Cada usuario tiene sus propias preferencias
  useEffect(() => {
    setPref(leer(documento))
  }, [documento])

  // Se aplica antes de pintar para que el cambio de tema animado capture el estado final
  useLayoutEffect(() => {
    const raiz = document.documentElement
    const aplicar = () => {
      raiz.dataset.tema = temaEfectivo(pref.tema)
      raiz.dataset.acento = pref.acento
      raiz.dataset.vidrio = pref.vidrio
      raiz.dataset.fondo = pref.fondo
      raiz.dataset.densidad = pref.densidad
      raiz.dataset.movimiento = pref.reducirMovimiento ? 'reducido' : 'normal'
      raiz.dataset.texto = pref.textoGrande ? 'grande' : 'normal'
    }
    aplicar()
    const consulta = window.matchMedia?.('(prefers-color-scheme: light)')
    if (pref.tema === 'sistema' && consulta) {
      consulta.addEventListener('change', aplicar)
      return () => consulta.removeEventListener('change', aplicar)
    }
  }, [pref])

  const cambiar = useCallback(
    (cambios) => {
      setPref((actual) => {
        const nuevas = { ...actual, ...cambios }
        try {
          localStorage.setItem(clave(documento), JSON.stringify(nuevas))
        } catch {
          /* sin almacenamiento: se aplican solo en esta sesion */
        }
        return nuevas
      })
    },
    [documento],
  )

  const restablecer = useCallback(() => cambiar(PREDETERMINADAS), [cambiar])
  const valor = useMemo(
    () => ({ pref, cambiar, restablecer, tema: temaEfectivo(pref.tema) }),
    [pref, cambiar, restablecer],
  )
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>
}
