import { Link } from 'react-router-dom'
import { Icono } from './Iconos'
import { Vacio } from './UI'

export default function CursosDeBeneficiario({ cursos, estado }) {
  const puede = ['admitido', 'matriculado'].includes(estado)
  return (
    <section className="glass seccion">
      <div className="seccion-titulo">
        <div>
          <h2>Cursos</h2>
          <p className="tenue pequeno">Matrículas y resultados</p>
        </div>
        {puede && (
          <Link to="/cursos" className="btn-suave">
            <Icono nombre="book" /> Matricular en un curso
          </Link>
        )}
      </div>
      {cursos.length === 0 ? (
        <Vacio
          icono="book"
          titulo="No está matriculado en ningún curso"
          texto={
            puede
              ? 'Abre el curso y búscalo por nombre o documento para matricularlo.'
              : 'Primero debe estar Admitido. Cambia su estado desde el encabezado de la ficha.'
          }
          accion={puede ? 'Ver cursos' : undefined}
          a={puede ? '/cursos' : undefined}
        />
      ) : (
        <ul className="filas">
          {cursos.map((m) => (
            <li key={m.id_matricula}>
              <Link to={`/cursos/${m.id_curso}`}>
                <span className="fila-icono"><Icono nombre="book" /></span>
                <span className="fila-texto">
                  <strong>{m.curso}</strong>
                  <span>
                    {m.numero_asistencias} asistencias
                    {m.nota_definitiva !== null && m.nota_definitiva !== undefined ? ` · nota ${m.nota_definitiva}` : ''}
                  </span>
                </span>
                <span className={`badge ${m.aprobo === null ? 'b-sin' : m.aprobo ? 'b-matriculado' : 'b-no_admitido'}`}>
                  {m.aprobo === null ? 'En curso' : m.aprobo ? 'Aprobó' : 'No aprobó'}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
