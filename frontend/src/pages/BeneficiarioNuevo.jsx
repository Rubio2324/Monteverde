import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../api'
import FormularioBeneficiario from '../components/FormularioBeneficiario'
import { Aviso, Titulo } from '../components/UI'
import { useResumen } from '../resumen'

export default function BeneficiarioNuevo() {
  const navegar = useNavigate()
  const { recargar } = useResumen()
  // Si viene de una inscripcion del formulario, sus datos se precargan
  const [params] = useSearchParams()
  const inscripcion = params.get('inscripcion')
  const [inicial, setInicial] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!inscripcion) return
    api(`/inscripciones/${inscripcion}/prellenado`)
      .then(setInicial)
      .catch((e) => setError(e.message))
  }, [inscripcion])

  async function guardar(cuerpo) {
    const ficha = await api('/beneficiarios', { method: 'POST', body: cuerpo })
    if (inscripcion) {
      // Si se registro con otro documento, la respuesta no se cierra sola: se marca aqui
      await api(`/inscripciones/${inscripcion}/atender`, { method: 'PATCH' }).catch(() => {})
    }
    recargar() // el aviso de inscripciones pendientes y la campana se actualizan
    navegar(`/beneficiarios/${ficha.numero_identificacion}`)
  }

  const volver = inscripcion ? `/inscripciones/${inscripcion}` : '/beneficiarios'
  const cargando = inscripcion && !inicial && !error

  return (
    <>
      <Link to={volver} className="volver">← {inscripcion ? `Inscripción #${inscripcion}` : 'Beneficiarios'}</Link>
      <div className="cabecera">
        <div>
          <Titulo>Nuevo beneficiario</Titulo>
          <p>
            {inscripcion
              ? `Datos precargados de la inscripción #${inscripcion}. Revísalos y completa lo que falte antes de guardar.`
              : 'Registro manual. Para inscripciones nuevas lo normal es importarlas desde el formulario.'}
          </p>
        </div>
      </div>
      {error && <div className="alerta" role="alert">No se pudieron precargar los datos: {error}</div>}
      {inicial?.pendientes?.length > 0 && (
        <Aviso tono="alerta" icono="alert" titulo="Completa estos datos a mano">
          {inicial.pendientes.join(' · ')}
        </Aviso>
      )}
      {cargando ? (
        <p className="tenue">Cargando datos de la inscripción…</p>
      ) : (
        <FormularioBeneficiario
          key={inicial ? 'precargado' : 'vacio'}
          inicial={inicial}
          modo="crear"
          onEnviar={guardar}
          cancelarA={volver}
        />
      )}
    </>
  )
}
