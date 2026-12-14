import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api'
import { useResumen } from '../resumen'
import FormularioBeneficiario from '../components/FormularioBeneficiario'
import { Titulo } from '../components/UI'

export default function BeneficiarioNuevo() {
  const navegar = useNavigate()
  const { recargar } = useResumen()

  async function guardar(cuerpo) {
    const ficha = await api('/beneficiarios', { method: 'POST', body: cuerpo })
    recargar() // si resolvio una inscripcion pendiente, el aviso y la campana se actualizan
    navegar(`/beneficiarios/${ficha.numero_identificacion}`)
  }

  return (
    <>
      <Link to="/beneficiarios" className="volver">← Beneficiarios</Link>
      <div className="cabecera">
        <div>
          <Titulo>Nuevo beneficiario</Titulo>
          <p>Registro manual. Para inscripciones nuevas lo normal es que lleguen solas desde el formulario.</p>
        </div>
      </div>
      <FormularioBeneficiario modo="crear" onEnviar={guardar} cancelarA="/beneficiarios" />
    </>
  )
}