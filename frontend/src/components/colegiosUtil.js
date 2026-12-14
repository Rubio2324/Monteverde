import { api } from '../api'

// Copia los nombres del catalogo, uno por linea: pegados en una opcion de la
// pregunta "Colegio del que proviene", Google Forms crea una opcion por linea.
export async function copiarListaFormulario() {
  const nombres = await api('/colegios/formulario')
  const texto = nombres.join('\n')
  try {
    await navigator.clipboard.writeText(texto)
  } catch {
    // Sin permiso de portapapeles: copia con un campo temporal
    const area = document.createElement('textarea')
    area.value = texto
    document.body.appendChild(area)
    area.select()
    document.execCommand('copy')
    area.remove()
  }
  return nombres.length
}

export const AYUDA_FORMULARIO =
  'En Google Forms abre la pregunta «Colegio del que proviene», borra sus opciones y pega en la primera: ' +
  'se crea una opción por línea. Deja activada la opción «Otro».'
