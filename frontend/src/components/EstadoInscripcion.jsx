export const ESTADOS_INSCRIPCION = {
  pendiente: 'Pendiente',
  procesada: 'Procesada',
  revision: 'En revisión',
  error: 'Con error',
  duplicada: 'Duplicada',
  descartada: 'Descartada',
}

export default function EstadoInscripcion({ valor }) {
  return <span className={`badge i-${valor}`}>{ESTADOS_INSCRIPCION[valor] ?? valor}</span>
}
