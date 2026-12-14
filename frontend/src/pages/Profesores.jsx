import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api'
import { useCatalogos } from '../catalogos'
import { AYUDA_PRECEPTORES, copiarListaFormulario } from '../components/colegiosUtil'
import EditarProfesor from '../components/EditarProfesor'
import ElegirPreceptor from '../components/ElegirPreceptor'
import FiltroPrograma from '../components/FiltroPrograma'
import { Icono } from '../components/Iconos'
import { Avatar, Pildoras, Titulo, Vacio } from '../components/UI'

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`
const sinTildes = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export default function Profesores() {
  const navegar = useNavigate()
  const cat = useCatalogos()
  const [lista, setLista] = useState(null)
  const [error, setError] = useState('')
  const [texto, setTexto] = useState('')
  const [filtro, setFiltro] = useState('activo')
  const [programa, setPrograma] = useState('')
  const [creando, setCreando] = useState(null) // {} nuevo, { pendiente } desde el formulario
  const [asignando, setAsignando] = useState(null)
  const [pendientes, setPendientes] = useState([])
  const [aviso, setAviso] = useState('')
  const [recarga, setRecarga] = useState(0)

  useEffect(() => {
    api('/profesores').then(setLista).catch((e) => setError(e.message))
    api('/profesores/pendientes').then(setPendientes).catch(() => {})
  }, [recarga])

  async function copiar() {
    try {
      const n = await copiarListaFormulario('/profesores/formulario')
      setAviso(`Se copiaron ${plural(n, 'opción', 'opciones')}. ${AYUDA_PRECEPTORES}`)
    } catch (e) {
      setError(e.message)
    }
  }

  const nombrePrograma = cat?.programas.find((p) => String(p.id) === programa)?.nombre
  const visibles = useMemo(() => {
    const q = sinTildes(texto.trim())
    return (lista ?? []).filter((p) =>
      (filtro === 'todos' || (filtro === 'preceptor' ? p.es_preceptor && p.estado === 'activo' : p.estado === filtro)) &&
      (!nombrePrograma || p.programas.includes(nombrePrograma)) &&
      (!q || sinTildes(`${p.nombres} ${p.apellidos} ${p.numero_identificacion} ${p.profesion ?? ''}`).includes(q)),
    )
  }, [lista, filtro, nombrePrograma, texto])

  const cuenta = (f) => (lista ?? []).filter((p) => (f === 'preceptor' ? p.es_preceptor && p.estado === 'activo' : p.estado === f)).length

  return (
    <>
      <div className="cabecera">
        <div>
          <Titulo>Profesores</Titulo>
          <p>Profesores de la corporación, los cursos que dictan y los beneficiarios que acompañan como preceptores.</p>
        </div>
        <div className="acciones">
          <button className="btn-suave" onClick={copiar}><Icono nombre="inbox" /> Copiar preceptores para el formulario</button>
          <button className="btn btn-grande" onClick={() => setCreando({})}><Icono nombre="plus" /> Nuevo profesor</button>
        </div>
      </div>

      {aviso && (
        <div className="aviso-exito aviso-cerrable" role="status">
          <Icono nombre="check" /> <span>{aviso}</span>
          <button className="btn-icono sin-borde" onClick={() => setAviso('')} title="Cerrar"><Icono nombre="close" /></button>
        </div>
      )}

      {pendientes.length > 0 && (
        <section className="glass del-formulario colegios-pendientes">
          <span className="dato-titulo">
            <Icono nombre="alert" /> Preceptores elegidos en el formulario que no están registrados
          </span>
          <p className="tenue pequeno">
            Regístralo como profesor o, si ya existe, indícalo. En los dos casos queda como preceptor de los beneficiarios
            que lo eligieron.
          </p>
          <ul className="filas">
            {pendientes.map((x) => (
              <li key={x.nombre}>
                <div className="fila-estatica">
                  <span className="fila-icono"><Icono nombre="profesor" /></span>
                  <span className="fila-texto">
                    <strong>{x.nombre}</strong>
                    <span>{plural(x.respuestas, 'respuesta', 'respuestas')} · {plural(x.beneficiarios, 'beneficiario', 'beneficiarios')} sin preceptor</span>
                  </span>
                  <button className="btn-suave" onClick={() => setAsignando(x)}>Es uno que ya existe</button>
                  <button className="btn" onClick={() => setCreando({ pendiente: x.nombre })}>Registrar profesor</button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="filtros-fila">
        <Pildoras
          etiqueta="Filtrar profesores"
          valor={filtro}
          onCambio={setFiltro}
          opciones={[
            { valor: 'todos', nombre: 'Todos', cuenta: lista?.length },
            { valor: 'activo', nombre: 'Activos', clase: 'e-matriculado', cuenta: lista ? cuenta('activo') : undefined },
            { valor: 'inactivo', nombre: 'Inactivos', clase: 'e-retirado', cuenta: lista ? cuenta('inactivo') : undefined },
            { valor: 'preceptor', nombre: 'Preceptores', clase: 'e-egresado', cuenta: lista ? cuenta('preceptor') : undefined },
          ]}
        />
      </div>

      <div className="herramientas">
        <div className="campo-busqueda">
          <Icono nombre="search" />
          <input placeholder="Buscar por nombre, documento o profesión" value={texto} onChange={(e) => setTexto(e.target.value)} />
        </div>
        <FiltroPrograma valor={programa} onCambio={setPrograma} />
      </div>

      {error && <div className="alerta" role="alert">{error}</div>}

      <section className="glass tabla-caja">
        <table className="tabla">
          <thead>
            <tr>
              <th>Profesor</th>
              <th>Documento</th>
              <th>Programas</th>
              <th className="col-conteo">Cursos vigentes</th>
              <th className="col-conteo">Acompaña</th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody>
            {visibles.map((p) => (
              <tr key={p.numero_identificacion} onClick={() => navegar(`/profesores/${p.numero_identificacion}`)}>
                <td className="nombre">
                  <span className="celda-persona">
                    <Avatar nombres={p.nombres} apellidos={p.apellidos} />
                    <span className="fila-texto">
                      <strong>{p.nombres} {p.apellidos}</strong>
                      <span>{p.profesion || 'Sin profesión registrada'}</span>
                    </span>
                  </span>
                </td>
                <td className="doc">{p.tipo_identificacion} {p.numero_identificacion}</td>
                <td>
                  {p.programas.length ? (
                    <span className="programas-celda">{p.programas.map((n) => <span key={n} className="pildora-programa">{n}</span>)}</span>
                  ) : <span className="tenue">Sin cursos vigentes</span>}
                </td>
                <td className="col-conteo">
                  <span className={`celda-conteo${p.cursos_vigentes ? '' : ' cero'}`} title={`${plural(p.cursos, 'curso', 'cursos')} en total`}>
                    <Icono nombre="book" /> {p.cursos_vigentes}
                  </span>
                </td>
                <td className="col-conteo">
                  {p.es_preceptor ? (
                    <span className={`celda-conteo${p.preceptuados ? '' : ' cero'}`} title="Beneficiarios que acompaña como preceptor">
                      <Icono nombre="users" /> {p.preceptuados}
                    </span>
                  ) : <span className="tenue">—</span>}
                </td>
                <td>
                  <span className="estado-celda">
                    <span className={`badge ${p.estado === 'activo' ? 'b-matriculado' : 'b-retirado'}`}>{p.estado === 'activo' ? 'Activo' : 'Inactivo'}</span>
                    {p.es_preceptor && <span className="badge b-egresado">Preceptor</span>}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {lista && visibles.length === 0 && (
          lista.length === 0 ? (
            <Vacio icono="profesor" titulo="Aún no hay profesores" texto="Registra el primero para asignarle cursos." accion="Nuevo profesor" onAccion={() => setCreando({})} />
          ) : (
            <Vacio icono="search" titulo="Sin resultados" texto="Prueba con otro nombre, filtro o programa." />
          )
        )}
      </section>

      {creando && (
        <EditarProfesor
          pendiente={creando.pendiente}
          onCerrar={() => setCreando(null)}
          onGuardado={(p) => navegar(`/profesores/${p.numero_identificacion}`)}
        />
      )}
      {asignando && (
        <ElegirPreceptor
          titulo="Es un profesor ya registrado"
          descripcion={`«${asignando.nombre}» se eligió como preceptor en el formulario. Elige el profesor que corresponde: queda como preceptor de ${plural(asignando.beneficiarios, 'beneficiario', 'beneficiarios')}.`}
          soloPreceptores={false}
          onCerrar={() => setAsignando(null)}
          onElegir={async (doc) => {
            const r = await api('/profesores/pendientes/asignar', {
              method: 'POST',
              body: { nombre: asignando.nombre, numero_identificacion_profesor: doc },
            })
            setAsignando(null)
            setRecarga((n) => n + 1)
            setAviso(`Quedó como preceptor de ${plural(r.asignados, 'beneficiario', 'beneficiarios')}. Recuerda que su nombre en el formulario debe ser igual al del sistema: copia la lista de preceptores.`)
          }}
        />
      )}
    </>
  )
}
