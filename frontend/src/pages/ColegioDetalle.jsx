import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api'
import { olvidarCatalogos } from '../catalogos'
import { AYUDA_FORMULARIO, copiarListaFormulario } from '../components/colegiosUtil'
import EditarColegio from '../components/EditarColegio'
import EditarContacto from '../components/EditarContacto'
import Estado from '../components/Estado'
import { Icono } from '../components/Iconos'
import { Avatar, Titulo, Vacio } from '../components/UI'

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`

export default function ColegioDetalle() {
  const { id } = useParams()
  const navegar = useNavigate()
  const [c, setC] = useState(null)
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')
  const [editando, setEditando] = useState(false)
  const [contacto, setContacto] = useState(null) // {} nuevo o el contacto a editar
  const [quitar, setQuitar] = useState(null)
  const [eliminando, setEliminando] = useState(false)

  const cargar = useCallback(async () => {
    try {
      setC(await api(`/colegios/${id}`))
      setError('')
    } catch (e) {
      setError(e.message)
    }
  }, [id])

  useEffect(() => {
    cargar()
  }, [cargar])

  async function quitarContacto(idContacto) {
    try {
      await api(`/colegios/${id}/contactos/${idContacto}`, { method: 'DELETE' })
      setQuitar(null)
      cargar()
    } catch (e) {
      setError(e.message)
    }
  }

  async function eliminar() {
    try {
      await api(`/colegios/${id}`, { method: 'DELETE' })
      olvidarCatalogos()
      navegar('/colegios', { replace: true })
    } catch (e) {
      setError(e.message)
      setEliminando(false)
    }
  }

  async function copiar() {
    const n = await copiarListaFormulario()
    setAviso(`Se copiaron ${plural(n, 'colegio', 'colegios')}. ${AYUDA_FORMULARIO}`)
  }

  if (!c) {
    return (
      <>
        <Link to="/colegios" className="volver">← Colegios</Link>
        {error ? <div className="alerta" role="alert">{error}</div> : <div className="glass esqueleto" style={{ height: 180 }} />}
      </>
    )
  }

  return (
    <>
      <Link to="/colegios" className="volver">← Colegios</Link>

      <section className="glass ficha-heroe aparecer">
        <div className="heroe-identidad">
          <span className="avatar xl avatar-icono"><Icono nombre="colegio" /></span>
          <div>
            <div className="heroe-titulo">
              <Titulo>{c.nombre}</Titulo>
            </div>
            <p className="tenue">{c.direccion || 'Sin dirección registrada'}</p>
          </div>
        </div>
        <div className="acciones">
          <button className="btn-suave" onClick={() => setEditando(true)}><Icono nombre="lapiz" /> Editar colegio</button>
          {c.beneficiarios === 0 && (
            eliminando ? (
              <>
                <span className="tenue pequeno">¿Eliminar el colegio y sus contactos?</span>
                <button className="btn-suave peligro" onClick={eliminar}>Sí, eliminar</button>
                <button className="btn-suave" onClick={() => setEliminando(false)}>No</button>
              </>
            ) : (
              <button className="btn-suave peligro" onClick={() => setEliminando(true)}>Eliminar</button>
            )
          )}
        </div>
        <ul className="heroe-datos">
          <li><span>Barrio</span><strong>{c.barrio || '—'}</strong></li>
          <li><span>Localidad</span><strong>{c.localidad_nombre || '—'}</strong></li>
          <li><span>Asociación</span><strong>{c.asociacion || 'Ninguna'}</strong></li>
          <li><span>Contactos</span><strong>{c.contactos}</strong></li>
          <li><span>Beneficiarios</span><strong>{c.beneficiarios}</strong></li>
        </ul>
      </section>

      {aviso && (
        <div className="aviso-exito aviso-cerrable" role="status">
          <Icono nombre="check" /> <span>{aviso}</span>
          {aviso.startsWith('Cambiaste') && <button className="btn-suave" onClick={copiar}>Copiar lista</button>}
          <button className="btn-icono sin-borde" onClick={() => setAviso('')} title="Cerrar"><Icono nombre="close" /></button>
        </div>
      )}
      {error && <div className="alerta" role="alert">{error}</div>}

      <div className="colegio-rejilla">
        <section className="glass seccion">
          <div className="seccion-titulo">
            <div>
              <h2>Contactos</h2>
              <p className="tenue pequeno">Personas del colegio con las que se comunica la corporación.</p>
            </div>
            <button className="btn-suave" onClick={() => setContacto({})}><Icono nombre="plus" /> Agregar contacto</button>
          </div>
          {c.lista_contactos.length === 0 ? (
            <Vacio icono="telefono" titulo="Sin contactos" texto="Agrega al rector, coordinador u orientador." accion="Agregar contacto" onAccion={() => setContacto({})} />
          ) : (
            <ul className="tarjetas-persona">
              {c.lista_contactos.map((k) => (
                <li key={k.id_contacto}>
                  <div className="persona-cab">
                    <Avatar nombres={k.nombre} apellidos="" />
                    <div>
                      <strong>{k.nombre}</strong>
                      {k.cargo && <span className="badge b-sin">{k.cargo}</span>}
                    </div>
                  </div>
                  <dl className="persona-datos">
                    <div><dt>Teléfono</dt><dd>{k.telefono || '—'}</dd></div>
                    <div><dt>Correo</dt><dd>{k.correo || '—'}</dd></div>
                  </dl>
                  <div className="fila-acciones">
                    {quitar === k.id_contacto ? (
                      <>
                        <span className="tenue pequeno">¿Quitar?</span>
                        <button className="btn-suave peligro" onClick={() => quitarContacto(k.id_contacto)}>Sí, quitar</button>
                        <button className="btn-suave" onClick={() => setQuitar(null)}>No</button>
                      </>
                    ) : (
                      <>
                        <button className="btn-suave" onClick={() => setContacto(k)}><Icono nombre="lapiz" /> Editar</button>
                        <button className="btn-suave" onClick={() => setQuitar(k.id_contacto)}>Quitar</button>
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="glass seccion">
          <div className="seccion-titulo">
            <div>
              <h2>Beneficiarios</h2>
              <p className="tenue pequeno">{plural(c.beneficiarios, 'beneficiario viene', 'beneficiarios vienen')} de este colegio.</p>
            </div>
          </div>
          {c.lista_beneficiarios.length === 0 ? (
            <Vacio icono="users" titulo="Ningún beneficiario" texto="Se asigna desde la ficha del beneficiario o al importar el formulario." />
          ) : (
            <ul className="filas">
              {c.lista_beneficiarios.map((b) => (
                <li key={b.numero_identificacion}>
                  <Link to={`/beneficiarios/${b.numero_identificacion}`}>
                    <Avatar nombres={b.nombres} apellidos={b.apellidos} />
                    <span className="fila-texto">
                      <strong>{b.nombres} {b.apellidos}</strong>
                      <span>{b.tipo_identificacion} {b.numero_identificacion}{b.grado ? ` · ${b.grado}` : ''}</span>
                    </span>
                    <Estado valor={b.estado} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {editando && (
        <EditarColegio
          colegio={c}
          onCerrar={() => setEditando(false)}
          onGuardado={(nuevo, { renombrado }) => {
            setEditando(false)
            setC(nuevo)
            if (renombrado)
              setAviso(`Cambiaste el nombre a «${nuevo.nombre}». Actualízalo también en el formulario de Google; si no, las respuestas con el nombre anterior llegarán como «no encontrado».`)
          }}
        />
      )}
      {contacto && (
        <EditarContacto
          idColegio={id}
          contacto={contacto.id_contacto ? contacto : null}
          onCerrar={() => setContacto(null)}
          onGuardado={() => {
            setContacto(null)
            cargar()
          }}
        />
      )}
    </>
  )
}
