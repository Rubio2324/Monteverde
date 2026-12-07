import { Link } from 'react-router-dom'
import { Icono } from '../components/Iconos'
import { Titulo } from '../components/UI'

const PASOS = [
  {
    icono: 'inbox',
    titulo: 'La familia llena el formulario',
    texto:
      'El aspirante o su acudiente responde el formulario de inscripción en Google Forms. Cada minuto el sistema trae las respuestas nuevas y crea al aspirante con sus acudientes.',
    a: '/inscripciones',
    accion: 'Ver inscripciones',
  },
  {
    icono: 'alert',
    titulo: 'Revisas los casos especiales',
    texto:
      'Si el documento ya existe, si un "antiguo" no coincide con su registro o si un acudiente tiene otro nombre, la respuesta queda En revisión. Corriges desde la ficha y luego la descartas.',
    a: '/inscripciones?estado=revision',
    accion: 'Ir a revisión',
  },
  {
    icono: 'sparkle',
    titulo: 'Decides la admisión',
    texto:
      'En la ficha de cada aspirante cambias su estado a Admitido o No admitido. Los menores de edad necesitan un acudiente vinculado para ser admitidos.',
    a: '/beneficiarios?estado=aspirante',
    accion: 'Ver aspirantes',
  },
  {
    icono: 'graduation',
    titulo: 'Matriculas en cursos',
    texto:
      'Con el aspirante admitido, lo matriculas en los cursos de su programa. Desde el curso ves la lista de inscritos.',
    a: '/cursos',
    accion: 'Ver cursos',
  },
  {
    icono: 'shield',
    titulo: 'Todo queda registrado',
    texto:
      'Cada consulta y cambio sobre los datos queda en la bitácora de auditoría, con usuario, fecha y resultado, como exige la protección de datos personales.',
    a: '/auditoria',
    accion: 'Ver auditoría',
  },
]

export default function Guia() {
  return (
    <>
      <div className="cabecera">
        <div>
          <Titulo>Guía del sistema</Titulo>
          <p>Cómo fluye la información, desde el formulario hasta la matrícula.</p>
        </div>
      </div>

      <ol className="guia">
        {PASOS.map((p, i) => (
          <li key={p.titulo} className="glass aparecer" style={{ '--i': i }}>
            <span className="guia-num">{i + 1}</span>
            <span className="guia-icono"><Icono nombre={p.icono} /></span>
            <div className="guia-texto">
              <h2>{p.titulo}</h2>
              <p>{p.texto}</p>
            </div>
            <Link to={p.a} className="btn-suave">
              {p.accion} <Icono nombre="arrow" />
            </Link>
          </li>
        ))}
      </ol>

      <section className="glass seccion aparecer atajos" style={{ '--i': PASOS.length }}>
        <h2>Atajos</h2>
        <ul className="sistema-datos">
          <li><span>Buscar un beneficiario desde cualquier pantalla</span><strong><kbd>Ctrl</kbd> + <kbd>K</kbd></strong></li>
          <li><span>Crear beneficiario o curso</span><strong>Botón <kbd>+</kbd> de la barra superior</strong></li>
          <li><span>Cambiar entre tema claro y oscuro</span><strong>Botón de sol o luna</strong></li>
        </ul>
      </section>
    </>
  )
}
