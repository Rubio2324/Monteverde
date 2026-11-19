import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api } from './api'

// Cifras del tablero, compartidas entre el Inicio y la barra lateral
const Contexto = createContext({ resumen: null, error: '', recargar: () => {} })
export const useResumen = () => useContext(Contexto)

const INTERVALO = 60_000

export function ResumenProvider({ children }) {
  const [resumen, setResumen] = useState(null)
  const [error, setError] = useState('')

  const recargar = useCallback(async () => {
    try {
      setResumen(await api('/resumen'))
      setError('')
    } catch (e) {
      setError(e.message)
    }
  }, [])

  useEffect(() => {
    recargar()
    const t = setInterval(recargar, INTERVALO)
    return () => clearInterval(t)
  }, [recargar])

  return <Contexto.Provider value={{ resumen, error, recargar }}>{children}</Contexto.Provider>
}
