export const DIAS = ['Lunes', 'Martes', 'Miercoles', 'Jueves', 'Viernes', 'Sabado', 'Domingo']

export const fecha = (iso) => (iso ? iso.split('-').reverse().join('/') : '—')

export const hora = (h) => (h ? h.slice(0, 5) : '—')

export const horario = (c) =>
  c.dia || c.hora_inicio
    ? `${c.dia ?? ''} ${c.hora_inicio ? `${hora(c.hora_inicio)}–${hora(c.hora_fin)}` : ''}`.trim()
    : '—'

// Fecha y hora local de Bogota para marcas de tiempo ISO (con zona horaria)
export const fechaHora = (iso) =>
  iso
    ? new Date(iso).toLocaleString('es-CO', {
        dateStyle: 'short',
        timeStyle: 'short',
        timeZone: 'America/Bogota',
      })
    : '—'

// Tiempo relativo en espanol: "hace 5 minutos", "ayer"...
export function hace(iso) {
  if (!iso) return ''
  const seg = (new Date(iso).getTime() - Date.now()) / 1000
  const rtf = new Intl.RelativeTimeFormat('es', { numeric: 'auto' })
  const pasos = [[60, 'second'], [3600, 'minute'], [86400, 'hour'], [604800, 'day'], [2629800, 'week']]
  let anterior = 1
  for (const [limite, unidad] of pasos) {
    if (Math.abs(seg) < limite) return rtf.format(Math.round(seg / anterior), unidad)
    anterior = limite
  }
  return new Date(iso).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' })
}

// Telefono: solo digitos y un + opcional al inicio (las letras no se dejan escribir)
export const soloTelefono = (v) => v.replace(/[^\d+]/g, '').replace(/(?!^)\+/g, '').slice(0, 16)
