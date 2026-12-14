import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api'
import FormularioBeneficiario from '../components/FormularioBeneficiario'
import { Titulo } from '../components/UI'

export default function BeneficiarioEditar() {
  const { documento } = useParams()
  const navegar = useNavigate()
  const [ficha, setFicha] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api(`/beneficiarios/${documento}`).then(setFicha).catch((e) => setError(e.message))
  }, [documento])

  async function guardar({ numero_identificacion: nuevo, ...cuerpo }) {
    let actual = documento
    if (nuevo && nuevo !== documento) {
      // Documento mal digitado: se corrige primero en todos sus registros
      await api(`/beneficiarios/${documento}/documento`, {
        method: 'PATCH',
        body: { numero_identificacion: nuevo, tipo_identificacion: cuerpo.tipo_identificacion },
      })
      actual = nuevo
    }
    try {
      await api(`/beneficiarios/${actual}`, { method: 'PATCH', body: cuerpo })
    } catch (e) {
      // "No se envio ningun cambio" no es un error si solo se corrigio el documento
      if (actual === documento || !/ningun cambio/i.test(e.message)) {
        if (actual !== documento) navegar(`/beneficiarios/${actual}/editar`, { replace: true })
        throw e
      }
    }
    navegar(`/beneficiarios/${actual}`)
  }

  return (
    <>
      <Link to={`/beneficiarios/${documento}`} className="volver">← Volver a la ficha</Link>
      {error && <div className="alerta" role="alert">{error}</div>}
      {ficha && (
        <>
          <div className="cabecera">
            <div>
              <Titulo>Editar beneficiario</Titulo>
              <p>{ficha.nombres} {ficha.apellidos} · {ficha.tipo_identificacion} {ficha.numero_identificacion}</p>
            </div>
          </div>
          <FormularioBeneficiario inicial={ficha} modo="editar" onEnviar={guardar} cancelarA={`/beneficiarios/${documento}`} />
        </>
      )}
    </>
  )
}