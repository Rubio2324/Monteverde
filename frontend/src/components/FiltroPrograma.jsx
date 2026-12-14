import { useCatalogos } from '../catalogos'

// Selector "Todos los programas / Juventus / Mejor Bachiller" para las listas
export default function FiltroPrograma({ valor, onCambio }) {
  const cat = useCatalogos()
  return (
    <select
      className="filtro-programa"
      value={valor}
      onChange={(e) => onCambio(e.target.value)}
      aria-label="Filtrar por programa"
    >
      <option value="">Todos los programas</option>
      {cat?.programas.map((p) => (
        <option key={p.id} value={p.id}>{p.nombre}</option>
      ))}
    </select>
  )
}
