// Mismas reglas de coherencia que el backend (app/services/coherencia.py)

const EDADES_DOCUMENTO = {
  RC: [0, 6, 'El registro civil se usa hasta los 6 años'],
  TI: [7, 17, 'La tarjeta de identidad corresponde a personas de 7 a 17 años'],
  CC: [18, 200, 'La cédula de ciudadanía es para mayores de edad'],
}

export function edad(nacimiento) {
  if (!nacimiento) return null
  const [a, m, d] = String(nacimiento).slice(0, 10).split('-').map(Number)
  const hoy = new Date()
  const cumplio = hoy.getMonth() + 1 > m || (hoy.getMonth() + 1 === m && hoy.getDate() >= d)
  return hoy.getFullYear() - a - (cumplio ? 0 : 1)
}

const comoLogico = (v) => (v === true || v === 'true' ? true : v === false || v === 'false' ? false : null)

// { documento, sacramentos }: mensaje de cada incoherencia, o null si cuadra
export function incoherencias({ tipo_identificacion, fecha_nacimiento, bautizado, primera_comunion }) {
  const r = { documento: null, sacramentos: null }
  const regla = EDADES_DOCUMENTO[tipo_identificacion]
  const anios = edad(fecha_nacimiento)
  if (regla && anios !== null && !Number.isNaN(anios) && (anios < regla[0] || anios > regla[1])) {
    r.documento = `${regla[2]}, pero según la fecha de nacimiento tiene ${anios} años.`
  }
  if (comoLogico(primera_comunion) === true && comoLogico(bautizado) === false) {
    r.sacramentos = 'Figura con primera comunión pero no bautizado; la comunión requiere el bautizo.'
  }
  return r
}
