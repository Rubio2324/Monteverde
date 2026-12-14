import { useEffect, useState } from 'react'
import { api } from '../api'
import { Icono } from '../components/Iconos'
import { Pildoras, Titulo, Vacio } from '../components/UI'
import { fechaHora } from '../util'

const TAMANO = 20

export const ACCIONES = {
  LOGIN: 'Inicio de sesión',
  CONSULTAR_BENEFICIARIO: 'Consultar ficha',
  LISTAR_BENEFICIARIOS: 'Listar beneficiarios',
  CREAR_BENEFICIARIO: 'Crear beneficiario',
  ACTUALIZAR_BENEFICIARIO: 'Editar beneficiario',
  CAMBIAR_ESTADO: 'Cambiar estado',
  CONSULTAR_HISTORIAL: 'Consultar historial',
  CONSULTAR_ACUDIENTES: 'Consultar acudientes',
  VINCULAR_ACUDIENTE: 'Vincular acudiente',
  DESVINCULAR_ACUDIENTE: 'Desvincular acudiente',
  CONSULTAR_CURSOS_BENEFICIARIO: 'Consultar cursos del beneficiario',
  CREAR_CURSO: 'Crear curso',
  ACTUALIZAR_CURSO: 'Editar curso',
  MATRICULAR: 'Matricular',
  CONSULTAR_PROFESOR: 'Consultar profesor',
  CREAR_PROFESOR: 'Crear profesor',
  ACTUALIZAR_PROFESOR: 'Editar profesor',
  ELIMINAR_PROFESOR: 'Eliminar profesor',
  LISTAR_COLEGIOS: 'Listar colegios',
  CONSULTAR_COLEGIO: 'Consultar colegio',
  CREAR_COLEGIO: 'Crear colegio',
  ACTUALIZAR_COLEGIO: 'Editar colegio',
  ELIMINAR_COLEGIO: 'Eliminar colegio',
  CREAR_CONTACTO: 'Crear contacto de colegio',
  ACTUALIZAR_CONTACTO: 'Editar contacto de colegio',
  ELIMINAR_CONTACTO: 'Eliminar contacto de colegio',
  ASIGNAR_COLEGIO: 'Asignar colegio del formulario',
  CONSULTAR_MATRICULAS: 'Consultar matrículas',
  IMPORTAR: 'Importar inscripciones',
  LISTAR_INSCRIPCIONES: 'Listar inscripciones',
  CONSULTAR_INSCRIPCION: 'Consultar inscripción',
  DESCARTAR_INSCRIPCION: 'Descartar inscripción',
  CONSULTAR_AUDITORIA: 'Consultar auditoría',
}

const VACIO = { usuario: '', accion: '', resultado: '', desde: '', hasta: '' }

export default function Auditoria() {
  const [filtros, setFiltros] = useState(VACIO)
  const [aplicados, setAplicados] = useState(VACIO)
  const [page, setPage] = useState(1)
  const [datos, setDatos] = useState(null)
  const [error, setError] = useState('')
  const [abierto, setAbierto] = useState(null)

  useEffect(() => {
    let vigente = true
    const params = new URLSearchParams({ page, size: TAMANO })
    for (const [k, v] of Object.entries(aplicados)) if (v) params.set(k, v)
    setError('')
    api(`/auditoria?${params}`)
      .then((d) => vigente && setDatos(d))
      .catch((e) => vigente && setError(e.message))
    return () => {
      vigente = false
    }
  }, [aplicados, page])

  const poner = (k) => (e) => setFiltros({ ...filtros, [k]: e.target.value })
  const aplicar = (cambios = {}) => {
    const nuevos = { ...filtros, ...cambios }
    setFiltros(nuevos)
    setAplicados(nuevos)
    setPage(1)
  }
  const hayFiltros = Object.values(aplicados).some(Boolean)
  const paginas = datos ? Math.max(1, Math.ceil(datos.total / datos.size)) : 1

  return (
    <>
      <div className="cabecera">
        <div>
          <Titulo>Auditoría</Titulo>
          <p>
            Registro de quién consultó o cambió información, cuándo y con qué resultado.
            {datos ? ` ${datos.total.toLocaleString('es-CO')} eventos${hayFiltros ? ' con estos filtros' : ''}.` : ''}
          </p>
        </div>
      </div>

      <Pildoras
        etiqueta="Resultado"
        valor={aplicados.resultado}
        onCambio={(resultado) => aplicar({ resultado })}
        opciones={[
          { valor: '', nombre: 'Todos' },
          { valor: 'ok', nombre: 'Exitosos', clase: 'e-matriculado' },
          { valor: 'fallo', nombre: 'Fallidos', clase: 'e-no_admitido' },
        ]}
      />

      <form
        className="glass filtros"
        onSubmit={(e) => {
          e.preventDefault()
          aplicar()
        }}
      >
        <label>
          Acción
          <select value={filtros.accion} onChange={poner('accion')}>
            <option value="">Todas</option>
            {Object.entries(ACCIONES).map(([v, n]) => <option key={v} value={v}>{n}</option>)}
          </select>
        </label>
        <label>
          Documento del usuario
          <input value={filtros.usuario} onChange={poner('usuario')} inputMode="numeric" maxLength={20} />
        </label>
        <label>
          Desde
          <input type="date" value={filtros.desde} onChange={poner('desde')} />
        </label>
        <label>
          Hasta
          <input type="date" value={filtros.hasta} onChange={poner('hasta')} />
        </label>
        <div className="filtros-acciones">
          <button className="btn"><Icono nombre="search" /> Filtrar</button>
          {hayFiltros && (
            <button type="button" className="btn-suave" onClick={() => { setFiltros(VACIO); setAplicados(VACIO); setPage(1) }}>
              Limpiar
            </button>
          )}
        </div>
      </form>

      {error && <div className="alerta" role="alert">{error}</div>}

      <section className="glass tabla-caja">
        {datos && datos.items.length === 0 ? (
          <Vacio icono="shield" titulo="Sin eventos" texto={hayFiltros ? 'No hay eventos con estos filtros.' : 'Aún no hay eventos registrados.'} />
        ) : (
          <table className="tabla tabla-auditoria">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Acción</th>
                <th>Usuario</th>
                <th>Recurso</th>
                <th>Resultado</th>
                <th>IP</th>
              </tr>
            </thead>
            <tbody>
              {datos?.items.map((a) => (
                <tr key={a.id_auditoria} onClick={() => setAbierto(abierto === a.id_auditoria ? null : a.id_auditoria)}>
                  <td className="doc">{fechaHora(a.fecha)}</td>
                  <td>
                    <strong className="accion">{ACCIONES[a.accion] ?? a.accion}</strong>
                    {abierto === a.id_auditoria && a.detalle && <span className="detalle">{a.detalle}</span>}
                    {abierto !== a.id_auditoria && a.detalle && <span className="detalle-pista">Ver detalle</span>}
                  </td>
                  <td className="doc">{a.numero_identificacion || 'Sistema'}</td>
                  <td className="doc recurso">{a.recurso || '—'}</td>
                  <td>
                    <span className={`badge ${a.resultado === 'ok' ? 'b-matriculado' : 'b-no_admitido'}`}>
                      {a.resultado === 'ok' ? 'Exitoso' : a.resultado === 'fallo' ? 'Fallido' : a.resultado}
                    </span>
                  </td>
                  <td className="doc">{a.ip || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div className="paginacion">
          <span>Página {page} de {paginas}</span>
          <div>
            <button className="btn-suave" disabled={page <= 1} onClick={() => setPage(page - 1)}>Anterior</button>
            <button className="btn-suave" disabled={page >= paginas} onClick={() => setPage(page + 1)}>Siguiente</button>
          </div>
        </div>
      </section>
      <p className="tenue pequeno nota">Consultar esta bitácora también queda registrado.</p>
    </>
  )
}
