import { useEffect, useState } from 'react'
import { api } from '../api'
import Estado from './Estado'
import { Icono } from './Iconos'
import { Avatar, Dialogo } from './UI'

// Buscar un beneficiario y dejar a este profesor como su preceptor
export default function AsignarPreceptuado({ profesor, actuales, onCerrar, onCambio }) {
  const [q, setQ] = useState('')
  const [resultados, setResultados] = useState([])
  const [enviando, setEnviando] = useState(null)
  const [mensaje, setMensaje] = useState('')
  const [error, setError] = useState('')
  const [suyos, setSuyos] = useState(() => new Set(actuales))

  useEffect(() => {
    const texto = q.trim()
    if (texto.length < 2) {
      setResultados([])
      return
    }
    let vigente = true
    const t = setTimeout(() => {
      api(`/beneficiarios?q=${encodeURIComponent(texto)}&size=8`)
        .then((d) => vigente && setResultados(d.items))
        .catch((e) => vigente && setError(e.message))
    }, 350)
    return () => {
      vigente = false
      clearTimeout(t)
    }
  }, [q])

  async function asignar(b) {
    setError('')
    setMensaje('')
    setEnviando(b.numero_identificacion)
    try {
      const r = await api(`/profesores/${profesor.numero_identificacion}/preceptuados`, {
        method: 'POST',
        body: { numero_identificacion_persona: b.numero_identificacion },
      })
      setSuyos((s) => new Set([...s, b.numero_identificacion]))
      setMensaje(`${b.nombres} ${b.apellidos} quedó a su cargo.${r.anterior ? ` Antes lo acompañaba ${r.anterior}.` : ''}`)
      onCambio()
    } catch (e) {
      setError(e.message)
    } finally {
      setEnviando(null)
    }
  }

  return (
    <Dialogo
      abierto
      titulo="Asignar beneficiario"
      descripcion={`${profesor.nombres} ${profesor.apellidos} será su preceptor. Si ya tenía otro, ese acompañamiento termina hoy y queda en el historial.`}
      onCerrar={onCerrar}
    >
      <div className="dialogo-form">
        <div className="campo-busqueda">
          <Icono nombre="search" />
          <input placeholder="Busca por nombre o documento (mínimo 2 letras)" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        {q.trim().length >= 2 && resultados.length === 0 && <p className="tenue pequeno">Sin coincidencias.</p>}
        <ul className="filas">
          {resultados.map((b) => {
            const suyo = suyos.has(b.numero_identificacion)
            return (
              <li key={b.numero_identificacion}>
                <div className="fila-estatica">
                  <Avatar nombres={b.nombres} apellidos={b.apellidos} />
                  <span className="fila-texto">
                    <strong>{b.nombres} {b.apellidos}</strong>
                    <span>{b.tipo_identificacion} {b.numero_identificacion}</span>
                  </span>
                  <Estado valor={b.estado} />
                  {suyo ? (
                    <span className="badge b-matriculado badge-icono"><Icono nombre="check" /> A su cargo</span>
                  ) : (
                    <button className="btn" disabled={enviando !== null} onClick={() => asignar(b)}>
                      {enviando === b.numero_identificacion ? '…' : 'Asignar'}
                    </button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
        {mensaje && <div className="aviso-exito" role="status"><Icono nombre="check" /> {mensaje}</div>}
        {error && <div className="alerta" role="alert">{error}</div>}
        <div className="form-pie">
          <button type="button" className="btn" onClick={onCerrar}>Listo</button>
        </div>
      </div>
    </Dialogo>
  )
}
