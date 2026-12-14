import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../api'
import { TIPOS_ACUDIENTE, VINCULOS } from '../components/Acudientes'
import Estado from '../components/Estado'
import { Icono } from '../components/Iconos'
import { Avatar, Dialogo, Titulo, Vacio } from '../components/UI'

const TAMANO = 24

// Edad cumplida a partir de la fecha de nacimiento (AAAA-MM-DD)
function edad(iso) {
  if (!iso) return null
  const [a, m, d] = iso.split('-').map(Number)
  const hoy = new Date()
  let anios = hoy.getFullYear() - a
  if (hoy.getMonth() + 1 < m || (hoy.getMonth() + 1 === m && hoy.getDate() < d)) anios -= 1
  return anios
}

function Hijo({ h }) {
  const anios = edad(h.fecha_nacimiento)
  return (
    <li>
      <Link to={`/beneficiarios/${h.numero_identificacion}`} className="hijo">
        <Avatar nombres={h.nombres} apellidos={h.apellidos} />
        <span className="fila-texto">
          <strong>{h.nombres} {h.apellidos}</strong>
          <span>
            {h.tipo_identificacion} {h.numero_identificacion}
            {anios !== null && ` · ${anios} ${anios === 1 ? 'año' : 'años'}`}
          </span>
        </span>
        <Estado valor={h.estado} />
      </Link>
    </li>
  )
}

function TarjetaAcudiente({ a, i, onEditar }) {
  const n = a.hijos.length
  // Parentesco bajo el nombre (como en la ficha). Si no es el mismo con todos sus
  // beneficiarios, se indica con quien: "Madre de Camila", "Tía de Juan"
  const distintos = [...new Set(a.hijos.map((h) => h.vinculo))]
  const parentescos = distintos.length <= 1
    ? distintos
    : a.hijos.map((h) => `${h.vinculo} de ${h.nombres.split(' ')[0]}`)
  return (
    <article className="glass acudiente-tarjeta aparecer" style={{ '--i': Math.min(i, 8) }}>
      <div className="acudiente-cab">
        <Avatar nombres={a.nombres} apellidos={a.apellidos} />
        <div className="acudiente-nombre">
          <strong>{a.nombres} {a.apellidos}</strong>
          {parentescos.length > 0 && (
            <span className="acudiente-parentescos">
              {parentescos.map((p) => <span key={p} className="badge b-sin">{p}</span>)}
            </span>
          )}
          <span>{a.tipo_identificacion} {a.numero_identificacion}{a.ocupacion ? ` · ${a.ocupacion}` : ''}</span>
        </div>
        <span className="acudiente-cuenta" title="Beneficiarios a cargo">
          <Icono nombre="users" /> {n}
        </span>
        <button type="button" className="btn-icono" onClick={() => onEditar(a)} title="Editar acudiente" aria-label={`Editar a ${a.nombres} ${a.apellidos}`}>
          <Icono nombre="lapiz" />
        </button>
      </div>

      <div className="acudiente-contacto">
        {a.telefono && (
          <a href={`tel:${a.telefono}`}><Icono nombre="telefono" />{a.telefono}</a>
        )}
        {a.correo && (
          <a href={`mailto:${a.correo}`}><Icono nombre="correo" />{a.correo}</a>
        )}
        {!a.telefono && !a.correo && <span className="tenue">Sin datos de contacto</span>}
      </div>

      <div className="acudiente-hijos">
        <span className="acudiente-hijos-titulo">
          {n === 0 ? 'Sin beneficiarios vinculados' : n === 1 ? 'Beneficiario a cargo' : `${n} beneficiarios a cargo`}
        </span>
        {n > 0 && (
          <ul className="filas">
            {a.hijos.map((h) => <Hijo key={h.numero_identificacion} h={h} />)}
          </ul>
        )}
      </div>
    </article>
  )
}

const aTexto = (v) => v ?? ''
const vacioANulo = (v) => (v.trim() === '' ? null : v.trim())

// Edita los datos del acudiente y su parentesco con cada beneficiario
function EditarAcudiente({ a, onCerrar, onGuardado }) {
  const [f, setF] = useState(() => ({
    numero_identificacion: a.numero_identificacion,
    tipo_identificacion: a.tipo_identificacion,
    nombres: a.nombres,
    apellidos: a.apellidos,
    telefono: aTexto(a.telefono),
    correo: aTexto(a.correo),
    ocupacion: aTexto(a.ocupacion),
  }))
  const [vinculos, setVinculos] = useState(() =>
    Object.fromEntries(a.hijos.map((h) => [h.numero_identificacion, h.vinculo])),
  )
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  const poner = (k) => (e) => setF({ ...f, [k]: e.target.value })

  async function guardar(e) {
    e.preventDefault()
    setError('')
    setEnviando(true)
    let doc = a.numero_identificacion
    try {
      const nuevoDoc = f.numero_identificacion.trim()
      if (nuevoDoc !== a.numero_identificacion) {
        // Documento mal digitado: se corrige en todos sus registros antes de lo demas
        await api(`/acudientes/${a.numero_identificacion}/documento`, {
          method: 'PATCH',
          body: { numero_identificacion: nuevoDoc },
        })
        doc = nuevoDoc
      }
      const datos = {
        tipo_identificacion: f.tipo_identificacion,
        nombres: f.nombres.trim(),
        apellidos: f.apellidos.trim(),
        telefono: vacioANulo(f.telefono),
        correo: vacioANulo(f.correo),
        ocupacion: vacioANulo(f.ocupacion),
      }
      // Solo se envia lo que cambio
      const cambios = Object.fromEntries(
        Object.entries(datos).filter(([k, v]) => (a[k] ?? null) !== v),
      )
      if (Object.keys(cambios).length) {
        await api(`/acudientes/${doc}`, { method: 'PATCH', body: cambios })
      }
      for (const h of a.hijos) {
        const nuevo = vinculos[h.numero_identificacion]
        if (nuevo !== h.vinculo) {
          await api(`/acudientes/${doc}/beneficiarios/${h.numero_identificacion}`, {
            method: 'PATCH',
            body: { vinculo: nuevo },
          })
        }
      }
      await onGuardado()
      onCerrar()
    } catch (err) {
      setError(err.message)
      setEnviando(false)
      if (doc !== a.numero_identificacion) await onGuardado() // el documento ya quedo corregido
    }
  }

  const cambiaDoc = f.numero_identificacion.trim() !== a.numero_identificacion

  return (
    <Dialogo
      abierto
      titulo="Editar acudiente"
      descripcion={`${a.tipo_identificacion} ${a.numero_identificacion}`}
      onCerrar={onCerrar}
    >
      <form className="dialogo-form" onSubmit={guardar}>
        <div className="form-rejilla">
          <label>
            Tipo de documento
            <select value={f.tipo_identificacion} onChange={poner('tipo_identificacion')}>
              {TIPOS_ACUDIENTE.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </label>
          <label>
            Número de documento
            <input
              value={f.numero_identificacion}
              onChange={poner('numero_identificacion')}
              inputMode="numeric"
              pattern="\d{5,15}"
              title="Entre 5 y 15 dígitos, sin puntos ni espacios"
              required
            />
            {cambiaDoc && (
              <span className="ayuda-campo">Se corregirá en todos sus registros y vínculos.</span>
            )}
          </label>
          <label>
            Nombres
            <input value={f.nombres} onChange={poner('nombres')} maxLength={120} required />
          </label>
          <label>
            Apellidos
            <input value={f.apellidos} onChange={poner('apellidos')} maxLength={120} required />
          </label>
          <label>
            Teléfono
            <input value={f.telefono} onChange={poner('telefono')} maxLength={30} inputMode="tel" />
          </label>
          <label>
            Correo
            <input type="email" value={f.correo} onChange={poner('correo')} maxLength={150} />
          </label>
          <label className="campo-ancho">
            Ocupación
            <input value={f.ocupacion} onChange={poner('ocupacion')} maxLength={120} />
          </label>
        </div>

        {a.hijos.length > 0 && (
          <div className="parentescos">
            <span className="acudiente-hijos-titulo">Parentesco con cada beneficiario</span>
            {a.hijos.map((h) => {
              const actual = vinculos[h.numero_identificacion]
              const opciones = VINCULOS.includes(actual) ? VINCULOS : [actual, ...VINCULOS]
              return (
                <label key={h.numero_identificacion} className="parentesco-fila">
                  <span className="celda-persona">
                    <Avatar nombres={h.nombres} apellidos={h.apellidos} />
                    <span>{h.nombres} {h.apellidos}</span>
                  </span>
                  <select
                    value={actual}
                    onChange={(e) => setVinculos({ ...vinculos, [h.numero_identificacion]: e.target.value })}
                    aria-label={`Parentesco con ${h.nombres} ${h.apellidos}`}
                  >
                    {opciones.map((v) => <option key={v} value={v}>{v}</option>)}
                  </select>
                </label>
              )
            })}
          </div>
        )}

        {error && <div className="alerta" role="alert">{error}</div>}
        <div className="form-pie">
          <button type="button" className="btn-suave" onClick={onCerrar}>Cancelar</button>
          <button className="btn" disabled={enviando}>{enviando ? 'Guardando…' : 'Guardar cambios'}</button>
        </div>
      </form>
    </Dialogo>
  )
}

export default function Acudientes() {
  const [params, setParams] = useSearchParams()
  const [texto, setTexto] = useState(params.get('q') ?? '')
  const [busqueda, setBusqueda] = useState(params.get('q') ?? '')
  const [page, setPage] = useState(1)
  const [datos, setDatos] = useState(null)
  const [error, setError] = useState('')
  const [editando, setEditando] = useState(null)

  // Espera a que el usuario deje de escribir antes de consultar
  useEffect(() => {
    const t = setTimeout(() => {
      const q = texto.trim()
      setBusqueda(q)
      setPage(1)
      setParams(q ? { q } : {}, { replace: true })
    }, 450)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [texto])

  const cargar = useCallback(() => {
    const consulta = new URLSearchParams({ page, size: TAMANO })
    if (busqueda) consulta.set('q', busqueda)
    return api(`/acudientes?${consulta}`)
  }, [busqueda, page])

  useEffect(() => {
    let vigente = true
    setError('')
    cargar()
      .then((d) => vigente && setDatos(d))
      .catch((e) => vigente && setError(e.message))
    return () => {
      vigente = false
    }
  }, [cargar])

  const paginas = datos ? Math.max(1, Math.ceil(datos.total / datos.size)) : 1
  const total = datos?.total ?? 0

  return (
    <>
      <div className="cabecera">
        <div>
          <Titulo>Acudientes</Titulo>
          <p>
            {datos
              ? `${total} ${total === 1 ? 'acudiente' : 'acudientes'}${busqueda ? ` que coinciden con “${busqueda}”` : ' registrados'}, cada uno con los beneficiarios que tiene a cargo.`
              : 'Cargando…'}
          </p>
        </div>
      </div>

      <div className="herramientas">
        <div className="campo-busqueda">
          <Icono nombre="search" />
          <input
            placeholder="Buscar por documento o nombre del acudiente o de un beneficiario"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
          />
        </div>
      </div>

      {error && <div className="alerta" role="alert">{error}</div>}

      {datos && datos.items.length === 0 && (
        <section className="glass">
          {busqueda ? (
            <Vacio icono="search" titulo="Sin resultados" texto="Prueba con otro nombre o documento." />
          ) : (
            <Vacio
              icono="familia"
              titulo="Aún no hay acudientes"
              texto="Se crean al importar una inscripción o al vincular uno desde la ficha de un beneficiario."
              accion="Ir a beneficiarios"
              a="/beneficiarios"
            />
          )}
        </section>
      )}

      {datos && datos.items.length > 0 && (
        <>
          <div className="acudientes-rejilla">
            {datos.items.map((a, i) => (
              <TarjetaAcudiente key={a.numero_identificacion} a={a} i={i} onEditar={setEditando} />
            ))}
          </div>
          {paginas > 1 && (
            <div className="paginacion glass">
              <span>Página {page} de {paginas}</span>
              <div>
                <button className="btn-suave" disabled={page <= 1} onClick={() => setPage(page - 1)}>Anterior</button>
                <button className="btn-suave" disabled={page >= paginas} onClick={() => setPage(page + 1)}>Siguiente</button>
              </div>
            </div>
          )}
        </>
      )}
      {editando && (
        <EditarAcudiente
          a={editando}
          onCerrar={() => setEditando(null)}
          onGuardado={async () => setDatos(await cargar())}
        />
      )}
    </>
  )
}
