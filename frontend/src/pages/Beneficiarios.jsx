import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../api'
import Estado, { ETIQUETAS } from '../components/Estado'
import FiltroPrograma from '../components/FiltroPrograma'
import { Icono } from '../components/Iconos'
import { Avatar, Pildoras, Titulo, Vacio } from '../components/UI'
import { useResumen } from '../resumen'

const TAMANO = 10

export default function Beneficiarios() {
  const navegar = useNavigate()
  const [params] = useSearchParams()
  const { resumen } = useResumen()
  const [texto, setTexto] = useState(params.get('q') ?? '')
  const [busqueda, setBusqueda] = useState(params.get('q') ?? '')
  const [estado, setEstado] = useState(params.get('estado') ?? '')
  const [programa, setPrograma] = useState(params.get('programa') ?? '')

  // El buscador de la barra superior y los enlaces del Inicio llegan por la URL
  useEffect(() => {
    setTexto(params.get('q') ?? '')
    setEstado(params.get('estado') ?? '')
    setPrograma(params.get('programa') ?? '')
    setPage(1)
  }, [params])
  const [page, setPage] = useState(1)
  const [datos, setDatos] = useState(null)
  const [error, setError] = useState('')

  // Espera a que el usuario deje de escribir antes de consultar
  useEffect(() => {
    const t = setTimeout(() => {
      setBusqueda(texto.trim())
      setPage(1)
    }, 450)
    return () => clearTimeout(t)
  }, [texto])

  useEffect(() => {
    let vigente = true
    const params = new URLSearchParams({ page, size: TAMANO })
    if (busqueda) params.set('q', busqueda)
    // "En revision" no es un estado del proceso: son los que tienen alguna alerta
    if (estado === 'revision') params.set('revision', 'true')
    else if (estado) params.set('estado', estado)
    if (programa) params.set('id_programa', programa)
    setError('')
    api(`/beneficiarios?${params}`)
      .then((d) => vigente && setDatos(d))
      .catch((e) => vigente && setError(e.message))
    return () => {
      vigente = false
    }
  }, [busqueda, estado, programa, page])

  const paginas = datos ? Math.max(1, Math.ceil(datos.total / datos.size)) : 1

  return (
    <>
      <div className="cabecera">
        <div>
          <Titulo>Beneficiarios</Titulo>
          <p>{datos ? `${datos.total} ${estado === 'revision' ? 'en revisión' : estado ? `en estado ${ETIQUETAS[estado]?.toLowerCase()}` : 'registrados'}${busqueda ? ` que coinciden con “${busqueda}”` : ''}` : 'Cargando…'}</p>
        </div>
        <Link to="/beneficiarios/nuevo" className="btn btn-grande"><Icono nombre="userPlus" /> Nuevo beneficiario</Link>
      </div>

      <Pildoras
        etiqueta="Filtrar por estado"
        valor={estado}
        onCambio={(v) => {
          setEstado(v)
          setPage(1)
        }}
        opciones={[
          { valor: '', nombre: 'Todos', cuenta: resumen?.beneficiarios },
          ...Object.entries(ETIQUETAS).map(([valor, nombre]) => ({
            valor,
            nombre,
            clase: `e-${valor}`,
            cuenta: resumen?.por_estado.find((e) => e.clave === valor)?.total,
          })),
          { valor: 'revision', nombre: 'En revisión', clase: 'e-revision', cuenta: resumen?.beneficiarios_en_revision },
        ]}
      />

      <div className="herramientas">
        <div className="campo-busqueda">
          <Icono nombre="search" />
          <input
            placeholder="Buscar por documento, nombres o apellidos"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
          />
        </div>
        <FiltroPrograma valor={programa} onCambio={(v) => { setPrograma(v); setPage(1) }} />
      </div>

      {error && <div className="alerta" role="alert">{error}</div>}

      <section className="glass tabla-caja">
        <table className="tabla">
          <thead>
            <tr>
              <th>Nombre</th>
              <th>Documento</th>
              <th>Programa</th>
              <th>Grado</th>
              <th className="col-conteo">Acudientes</th>
              <th className="col-conteo">Cursos</th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody>
            {datos?.items.map((b) => (
              <tr key={b.numero_identificacion} onClick={() => navegar(`/beneficiarios/${b.numero_identificacion}`)}>
                <td className="nombre">
                  <span className="celda-persona">
                    <Avatar nombres={b.nombres} apellidos={b.apellidos} />
                    {b.nombres} {b.apellidos}
                  </span>
                </td>
                <td className="doc">{b.tipo_identificacion} {b.numero_identificacion}</td>
                <td>
                  {b.programas?.length ? (
                    <span className="programas-celda">
                      {b.programas.map((p) => <span key={p} className="pildora-programa">{p}</span>)}
                    </span>
                  ) : (
                    <span className="sin-programa">Sin programa</span>
                  )}
                </td>
                <td>{b.grado || '—'}</td>
                <td className="col-conteo">
                  <span className={`celda-conteo${b.acudientes ? '' : ' cero'}`} title={`${b.acudientes} acudiente${b.acudientes === 1 ? '' : 's'}`}>
                    <Icono nombre="familia" /> {b.acudientes}
                  </span>
                </td>
                <td className="col-conteo">
                  <span className={`celda-conteo${b.cursos ? '' : ' cero'}`} title={`Matriculado en ${b.cursos} curso${b.cursos === 1 ? '' : 's'}`}>
                    <Icono nombre="book" /> {b.cursos}
                  </span>
                </td>
                <td>
                  <span className="estado-celda">
                    <Estado valor={b.estado} />
                    {b.alertas?.length > 0 && (
                      <span className="badge b-revision badge-icono" title={b.alertas.join(' · ')}>
                        <Icono nombre="alert" /> En revisión
                      </span>
                    )}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {datos && datos.items.length === 0 && (
          busqueda || estado || programa ? (
            <Vacio icono="search" titulo="Sin resultados" texto="Prueba con otro nombre, documento, estado o programa." />
          ) : (
            <Vacio
              icono="users"
              titulo="Aún no hay beneficiarios"
              texto="Llegan solos desde el formulario de inscripción, o puedes registrarlos a mano."
              accion="Registrar el primero"
              a="/beneficiarios/nuevo"
            />
          )
        )}

        <div className="paginacion">
          <span>Página {page} de {paginas}</span>
          <div>
            <button className="btn-suave" disabled={page <= 1} onClick={() => setPage(page - 1)}>Anterior</button>
            <button className="btn-suave" disabled={page >= paginas} onClick={() => setPage(page + 1)}>Siguiente</button>
          </div>
        </div>
      </section>
    </>
  )
}