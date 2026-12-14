// Reglas del numero de documento segun su tipo (las mismas del backend:
// app/schemas/validadores.py). Registraduria: NUIP de 10 digitos (11 en los NIP
// antiguos); Minsalud/SISPRO: CC hasta 10, CE hasta 6-7, PA hasta 16 alfanumerico;
// Res. 572 de 2022: PPT hasta 8.
const REGLAS = {
  RC: { min: 10, max: 11, numerico: true, texto: 'El registro civil (NUIP) tiene 10 u 11 dígitos' },
  TI: { min: 10, max: 11, numerico: true, texto: 'La tarjeta de identidad tiene 10 u 11 dígitos' },
  CC: { min: 3, max: 10, numerico: true, texto: 'La cédula de ciudadanía tiene entre 3 y 10 dígitos' },
  CE: { min: 3, max: 7, numerico: true, texto: 'La cédula de extranjería tiene entre 3 y 7 dígitos' },
  PPT: { min: 3, max: 8, numerico: true, texto: 'El permiso por protección temporal tiene entre 3 y 8 dígitos' },
  PA: { min: 5, max: 16, numerico: false, texto: 'El pasaporte tiene entre 5 y 16 letras o números' },
  OTRO: { min: 3, max: 16, numerico: false, texto: 'El documento tiene entre 3 y 16 letras o números' },
}

export const reglaDocumento = (tipo) => REGLAS[tipo] ?? REGLAS.OTRO

// Lo que se escribe: solo digitos (o letras y digitos en pasaporte/otro). No se corta
// en el maximo para que un numero de mas se vea y se corrija, en vez de truncarse
export function limpiarDocumento(tipo, valor) {
  const r = reglaDocumento(tipo)
  const limpio = r.numerico ? valor.replace(/\D/g, '') : valor.toUpperCase().replace(/[^A-Z0-9]/g, '')
  return limpio.slice(0, 20)
}

// Mensaje si no cumple la regla; null si esta bien (o vacio)
export function errorDocumento(tipo, valor) {
  const v = (valor ?? '').trim()
  if (!v) return null
  const r = reglaDocumento(tipo)
  const forma = r.numerico ? /^\d+$/ : /^[A-Z0-9]+$/
  if (!forma.test(v) || v.length < r.min || v.length > r.max) return `${r.texto} (tiene ${v.length}).`
  return null
}

// Atributos del <input>: el navegador no deja enviar si no cumple el patron
export function atributosDocumento(tipo) {
  const r = reglaDocumento(tipo)
  return {
    inputMode: r.numerico ? 'numeric' : 'text',
    pattern: r.numerico ? `\\d{${r.min},${r.max}}` : `[A-Z0-9]{${r.min},${r.max}}`,
    title: r.texto,
  }
}
