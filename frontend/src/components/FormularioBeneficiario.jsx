import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { olvidarCatalogos, useCatalogos } from '../catalogos'
import { incoherencias } from '../coherencia'
import { atributosDocumento, errorDocumento, limpiarDocumento } from '../documentos'
import { soloTelefono } from '../util'
import { Icono } from './Iconos'

const TIPOS = [
  ['TI', 'Tarjeta de identidad'],
  ['RC', 'Registro civil'],
  ['CC', 'Cédula de ciudadanía'],
  ['CE', 'Cédula de extranjería'],
  ['PPT', 'Permiso por protección temporal'],
  ['PA', 'Pasaporte'],
  ['OTRO', 'Otro'],
]

const PASOS = [
  { titulo: 'Identificación', texto: 'Programa, documento y autorización' },
  { titulo: 'Contacto y ubicación', texto: 'Dónde vive y cómo contactarlo' },
  { titulo: 'Formación y fe', texto: 'Colegio, grado y sacramentos' },
  { titulo: 'Documentos y notas', texto: 'Enlaces y observaciones' },
]

const VACIO = {
  programas: [],
  tipo_identificacion: 'TI',
  numero_identificacion: '',
  nombres: '',
  apellidos: '',
  fecha_nacimiento: '',
  autoriza_tratamiento_datos: false,
  telefono: '',
  correo: '',
  direccion: '',
  id_barrio: '',
  localidad: '',
  barrio: '',
  estrato_socioeconomico: '',
  id_eps: '',
  id_religion: '',
  bautizado: '',
  primera_comunion: '',
  id_institucion: '',
  grado: '',
  subgrupo: '',
  observaciones: '',
  foto_url: '',
  boletin_url: '',
}

// Nadie puede haber nacido este anio: la fecha maxima es el 31 de diciembre del anio anterior
const NACIMIENTO_MAX = `${new Date().getFullYear() - 1}-12-31`
const NACIMIENTO_MIN = '1920-01-01'

const aTexto = (v) => (v === null || v === undefined ? '' : String(v))

function desdeFicha(ficha) {
  const f = { ...VACIO }
  for (const k of Object.keys(VACIO)) {
    // Lo que no venga (p. ej. al precargar desde una inscripcion) conserva el valor por defecto
    f[k] = k === 'autoriza_tratamiento_datos' ? !!ficha[k] : ficha[k] == null ? VACIO[k] : aTexto(ficha[k])
  }
  // La ficha trae [{id_programa, nombre}]; el precargado de una inscripcion trae [id]
  f.programas = (ficha.programas ?? []).map((p) => Number(p?.id_programa ?? p))
  return f
}

const texto = (v) => (v.trim() === '' ? null : v.trim())
const entero = (v) => (v === '' ? null : Number(v))
const logico = (v) => (v === '' ? null : v === 'true')

function armar(f) {
  return {
    programas: f.programas,
    tipo_identificacion: f.tipo_identificacion,
    nombres: f.nombres.trim(),
    apellidos: f.apellidos.trim(),
    fecha_nacimiento: f.fecha_nacimiento,
    autoriza_tratamiento_datos: f.autoriza_tratamiento_datos,
    telefono: texto(f.telefono),
    correo: texto(f.correo),
    direccion: texto(f.direccion),
    localidad: f.localidad || null,
    barrio: texto(f.barrio),
    estrato_socioeconomico: entero(f.estrato_socioeconomico),
    id_eps: entero(f.id_eps),
    id_religion: entero(f.id_religion),
    id_institucion: entero(f.id_institucion),
    bautizado: logico(f.bautizado),
    primera_comunion: logico(f.primera_comunion),
    grado: texto(f.grado),
    subgrupo: texto(f.subgrupo),
    observaciones: texto(f.observaciones),
    foto_url: texto(f.foto_url),
    boletin_url: texto(f.boletin_url),
  }
}

export default function FormularioBeneficiario({ inicial, modo, onEnviar, cancelarA }) {
  const cat = useCatalogos()
  const editar = modo === 'editar'
  const [f, setF] = useState(inicial ? desdeFicha(inicial) : VACIO)
  const [paso, setPaso] = useState(0)
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  const pasos = useRef([])
  const ultimo = paso === PASOS.length - 1

  const poner = (k) => (e) => setF({ ...f, [k]: e.target.value })

  // Al editar, la ficha trae id_barrio: se completan localidad y barrio desde el catalogo
  useEffect(() => {
    if (!cat || !f.id_barrio || f.barrio) return
    const b = cat.barrios.find((x) => String(x.id) === String(f.id_barrio))
    if (b) setF((actual) => ({ ...actual, barrio: b.nombre, localidad: b.localidad ?? '' }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cat])

  // Barrios ya registrados en la localidad elegida, como sugerencias
  const sugerencias = (cat?.barrios ?? []).filter((b) => b.localidad === f.localidad)

  // Datos que no cuadran entre si (tipo de documento vs. edad, sacramentos)
  const incoherente = incoherencias(f)
  const reglaDelPaso = {
    0: f.programas.length === 0 ? 'Elige al menos un programa.' : incoherente.documento,
    2: incoherente.sacramentos,
  }
  const alternarPrograma = (id) =>
    setF((actual) => ({
      ...actual,
      programas: actual.programas.includes(id)
        ? actual.programas.filter((p) => p !== id)
        : [...actual.programas, id],
    }))

  // Revisa los campos de un paso; si algo falla lo muestra y devuelve false
  function valido(i) {
    if (reglaDelPaso[i]) {
      setPaso(i)
      setError(`Corrige antes de continuar: ${reglaDelPaso[i]}`)
      return false
    }
    const caja = pasos.current[i]
    if (!caja) return true
    const campos = [...caja.querySelectorAll('input, select, textarea')]
    const malo = campos.find((c) => !c.checkValidity())
    if (!malo) return true
    setPaso(i)
    setTimeout(() => malo.reportValidity(), 50)
    return false
  }

  function ir(destino) {
    // Al crear no se avanza con datos invalidos; al editar se puede saltar libremente
    if (!editar && destino > paso) {
      for (let i = paso; i < destino; i++) if (!valido(i)) return
    }
    setError('')
    setPaso(destino)
  }

  async function enviar(e) {
    e.preventDefault()
    if (!editar && !ultimo) return ir(paso + 1)
    for (let i = 0; i < PASOS.length; i++) if (!valido(i)) return
    setError('')
    setEnviando(true)
    try {
      const cuerpo = armar(f)
      olvidarCatalogos() // por si se registra un barrio nuevo
      // Al editar tambien va el documento: si cambio, la pagina pide la correccion primero
      await onEnviar({ numero_identificacion: f.numero_identificacion.trim(), ...cuerpo })
    } catch (err) {
      setError(err.message)
      setEnviando(false)
    }
  }

  const sino = (k) => (
    <select value={f[k]} onChange={poner(k)}>
      <option value="">Sin dato</option>
      <option value="true">Sí</option>
      <option value="false">No</option>
    </select>
  )

  const Paso = ({ i, children }) => (
    <fieldset className="paso-form" hidden={paso !== i} ref={(el) => (pasos.current[i] = el)}>
      <legend>
        <span className="tenue pequeno">Paso {i + 1} de {PASOS.length}</span>
        {PASOS[i].titulo}
      </legend>
      {children}
    </fieldset>
  )

  return (
    <div className="asistente">
      <ol className="asistente-pasos glass">
        {PASOS.map((p, i) => (
          <li key={p.titulo} className={i === paso ? 'actual' : i < paso ? 'hecho' : ''}>
            <button type="button" onClick={() => ir(i)}>
              <span className="paso-num">{i < paso && !editar ? <Icono nombre="check" /> : i + 1}</span>
              <span className="paso-texto">
                <strong>{p.titulo}</strong>
                <span>{p.texto}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>

      <form className="glass form-panel" onSubmit={enviar} noValidate>
        {Paso({ i: 0, children: (
          <div className="form-rejilla">
            <fieldset className="campo-ancho programas-form">
              <legend>Programa</legend>
              <div className="programas-opciones">
                {(cat?.programas ?? []).map((p) => (
                  <label key={p.id} className={`opcion-programa${f.programas.includes(p.id) ? ' activa' : ''}`}>
                    <input type="checkbox" checked={f.programas.includes(p.id)} onChange={() => alternarPrograma(p.id)} />
                    {p.nombre}
                  </label>
                ))}
                {!cat && <span className="tenue pequeno">Cargando programas…</span>}
              </div>
              {f.programas.length === 0 && (
                <span className="ayuda-campo">Elige al menos un programa (puede estar en varios).</span>
              )}
            </fieldset>
            <label>
              Tipo de documento
              <select value={f.tipo_identificacion} onChange={poner('tipo_identificacion')}>
                {TIPOS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
              </select>
            </label>
            <label>
              Número de documento
              <input
                value={f.numero_identificacion}
                onChange={(e) => setF({ ...f, numero_identificacion: limpiarDocumento(f.tipo_identificacion, e.target.value) })}
                {...atributosDocumento(f.tipo_identificacion)}
                required
              />
              {errorDocumento(f.tipo_identificacion, f.numero_identificacion) && (
                <span className="ayuda-campo">{errorDocumento(f.tipo_identificacion, f.numero_identificacion)}</span>
              )}
              {editar && f.numero_identificacion.trim() !== inicial.numero_identificacion && (
                <span className="ayuda-campo">
                  Se corregirá en todos sus registros (cursos, estados, acudientes e inscripciones).
                </span>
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
              Fecha de nacimiento
              <input
                type="date"
                value={f.fecha_nacimiento}
                onChange={poner('fecha_nacimiento')}
                min={NACIMIENTO_MIN}
                max={NACIMIENTO_MAX}
                required
              />
              {incoherente.documento && (
                <span className="ayuda-campo">{incoherente.documento} Revisa el tipo de documento o la fecha.</span>
              )}
            </label>
            <label className="check campo-ancho tarjeta-check">
              <input
                type="checkbox"
                checked={f.autoriza_tratamiento_datos}
                onChange={(e) => setF({ ...f, autoriza_tratamiento_datos: e.target.checked })}
              />
              <span>
                <strong>Autorización de tratamiento de datos</strong>
                El titular o su representante legal autoriza el tratamiento de sus datos personales (Ley 1581 de 2012).
              </span>
            </label>
          </div>
        ) })}

        {Paso({ i: 1, children: (
          <div className="form-rejilla">
            <label>
              Teléfono
              <input
                value={f.telefono}
                onChange={(e) => setF({ ...f, telefono: soloTelefono(e.target.value) })}
                inputMode="tel"
                pattern="\+?\d{7,15}"
                title="Solo números, entre 7 y 15 dígitos"
              />
            </label>
            <label>
              Correo
              <input type="email" value={f.correo} onChange={poner('correo')} maxLength={150} />
            </label>
            <label className="campo-ancho">
              Dirección
              <input value={f.direccion} onChange={poner('direccion')} maxLength={200} />
            </label>
            <label>
              Localidad
              <select
                value={f.localidad}
                // Al cambiar de localidad el barrio anterior ya no aplica
                onChange={(e) => setF({ ...f, localidad: e.target.value, barrio: '' })}
                required={f.barrio.trim() !== ''}
              >
                <option value="">Sin dato</option>
                {cat?.localidades.map((l) => (
                  <option key={l.id} value={l.id}>{l.nombre}</option>
                ))}
              </select>
            </label>
            <label>
              Barrio
              <input
                value={f.barrio}
                onChange={poner('barrio')}
                maxLength={120}
                list="barrios-de-localidad"
                placeholder={f.localidad ? 'Escribe el barrio' : 'Primero elige la localidad'}
                disabled={!f.localidad && !f.barrio}
                required={f.localidad !== ''}
                autoComplete="off"
              />
              <datalist id="barrios-de-localidad">
                {sugerencias.map((b) => <option key={b.id} value={b.nombre} />)}
              </datalist>
            </label>
            <label>
              Estrato
              <select value={f.estrato_socioeconomico} onChange={poner('estrato_socioeconomico')}>
                <option value="">Sin dato</option>
                {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
            <label>
              EPS
              <select value={f.id_eps} onChange={poner('id_eps')}>
                <option value="">Sin dato</option>
                {cat?.eps.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
              </select>
            </label>
          </div>
        ) })}

        {Paso({ i: 2, children: (
          <div className="form-rejilla">
            <label>
              Institución
              <select value={f.id_institucion} onChange={poner('id_institucion')}>
                <option value="">Sin dato</option>
                {cat?.instituciones.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
              </select>
            </label>
            <label>
              Grado
              <input value={f.grado} onChange={poner('grado')} maxLength={30} />
            </label>
            <label>
              Subgrupo
              <input value={f.subgrupo} onChange={poner('subgrupo')} maxLength={30} />
            </label>
            <label>
              Religión <span className="opcional">dato sensible · opcional</span>
              <select value={f.id_religion} onChange={poner('id_religion')}>
                <option value="">Sin dato</option>
                {cat?.religiones.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
              </select>
            </label>
            <label>
              Bautizado
              {sino('bautizado')}
            </label>
            <label>
              Primera comunión
              {sino('primera_comunion')}
              {incoherente.sacramentos && <span className="ayuda-campo">{incoherente.sacramentos}</span>}
            </label>
          </div>
        ) })}

        {Paso({ i: 3, children: (
          <div className="form-rejilla">
            <label>
              Foto (enlace de Google Drive)
              <input type="url" value={f.foto_url} onChange={poner('foto_url')} maxLength={500} placeholder="https://drive.google.com/…" />
            </label>
            <label>
              Boletín (enlace de Google Drive)
              <input type="url" value={f.boletin_url} onChange={poner('boletin_url')} maxLength={500} placeholder="https://drive.google.com/…" />
            </label>
            <label className="campo-ancho">
              Observaciones
              <textarea rows="4" value={f.observaciones} onChange={poner('observaciones')} />
            </label>
          </div>
        ) })}

        {error && <div className="alerta" role="alert">{error}</div>}

        <div className="form-pie">
          <Link to={cancelarA} className="btn-suave">Cancelar</Link>
          <span className="espaciador" />
          {paso > 0 && (
            <button type="button" className="btn-suave" onClick={() => ir(paso - 1)}>Anterior</button>
          )}
          {!ultimo && (
            <button type="button" className={editar ? 'btn-suave' : 'btn'} onClick={() => ir(paso + 1)}>
              Siguiente <Icono nombre="arrow" />
            </button>
          )}
          {(editar || ultimo) && (
            <button className="btn" disabled={enviando}>
              {enviando ? 'Guardando…' : editar ? 'Guardar cambios' : 'Registrar beneficiario'}
            </button>
          )}
        </div>
      </form>
    </div>
  )
}
