import { useAuth } from '../auth'
import { Icono } from '../components/Iconos'
import { usePreferencias } from '../preferencias'

const ACENTOS = [
  { valor: 'verde', nombre: 'Monteverde' },
  { valor: 'azul', nombre: 'Azul' },
  { valor: 'violeta', nombre: 'Violeta' },
  { valor: 'ambar', nombre: 'Ámbar' },
  { valor: 'coral', nombre: 'Coral' },
]

function Segmentado({ valor, opciones, onCambio, etiqueta }) {
  return (
    <div className="segmentado" role="radiogroup" aria-label={etiqueta}>
      {opciones.map((o) => (
        <button
          key={o.valor}
          role="radio"
          aria-checked={valor === o.valor}
          className={valor === o.valor ? 'activo' : ''}
          onClick={() => onCambio(o.valor)}
        >
          {o.icono && <Icono nombre={o.icono} />}
          {o.nombre}
        </button>
      ))}
    </div>
  )
}

function Interruptor({ activo, onCambio, etiqueta }) {
  return (
    <button
      role="switch"
      aria-checked={activo}
      aria-label={etiqueta}
      className={`interruptor${activo ? ' activo' : ''}`}
      onClick={() => onCambio(!activo)}
    >
      <span />
    </button>
  )
}

function Opcion({ titulo, texto, children }) {
  return (
    <div className="opcion">
      <div className="opcion-texto">
        <strong>{titulo}</strong>
        {texto && <span>{texto}</span>}
      </div>
      {children}
    </div>
  )
}

export default function Preferencias() {
  const { user } = useAuth()
  const { pref, cambiar, restablecer } = usePreferencias()

  return (
    <>
      <div className="cabecera">
        <div>
          <h1>Preferencias</h1>
          <p>Ajusta cómo se ve y se comporta el sistema. Los cambios se aplican al instante y se guardan para tu usuario en este equipo.</p>
        </div>
        <button className="btn-suave" onClick={restablecer}>
          <Icono nombre="refresh" /> Restablecer
        </button>
      </div>

      <div className="preferencias">
        <section className="glass seccion aparecer" style={{ '--i': 0 }}>
          <h2>Apariencia</h2>
          <Opcion titulo="Tema" texto="Claro, oscuro o el mismo de tu sistema operativo.">
            <Segmentado
              etiqueta="Tema"
              valor={pref.tema}
              onCambio={(tema) => cambiar({ tema })}
              opciones={[
                { valor: 'oscuro', nombre: 'Oscuro', icono: 'moon' },
                { valor: 'claro', nombre: 'Claro', icono: 'sun' },
                { valor: 'sistema', nombre: 'Sistema', icono: 'settings' },
              ]}
            />
          </Opcion>
          <Opcion titulo="Color de acento" texto="Botones, enlaces y elementos destacados.">
            <div className="muestras" role="radiogroup" aria-label="Color de acento">
              {ACENTOS.map((a) => (
                <button
                  key={a.valor}
                  role="radio"
                  aria-checked={pref.acento === a.valor}
                  title={a.nombre}
                  className={`muestra m-${a.valor}${pref.acento === a.valor ? ' activa' : ''}`}
                  onClick={() => cambiar({ acento: a.valor })}
                >
                  {pref.acento === a.valor && <Icono nombre="check" />}
                </button>
              ))}
            </div>
          </Opcion>
          <Opcion titulo="Efecto vidrio" texto="Cuánto se difumina el fondo detrás de los paneles.">
            <Segmentado
              etiqueta="Efecto vidrio"
              valor={pref.vidrio}
              onCambio={(vidrio) => cambiar({ vidrio })}
              opciones={[
                { valor: 'suave', nombre: 'Suave' },
                { valor: 'medio', nombre: 'Medio' },
                { valor: 'intenso', nombre: 'Intenso' },
              ]}
            />
          </Opcion>
        </section>

        <section className="glass seccion aparecer" style={{ '--i': 1 }}>
          <h2>Navegación y lectura</h2>
          <Opcion titulo="Menú lateral compacto" texto="Muestra solo los íconos para tener más espacio.">
            <Interruptor etiqueta="Menú lateral compacto" activo={pref.menuCompacto} onCambio={(v) => cambiar({ menuCompacto: v })} />
          </Opcion>
          <Opcion titulo="Densidad" texto="Espacio entre filas de tablas y paneles.">
            <Segmentado
              etiqueta="Densidad"
              valor={pref.densidad}
              onCambio={(densidad) => cambiar({ densidad })}
              opciones={[
                { valor: 'comoda', nombre: 'Cómoda' },
                { valor: 'compacta', nombre: 'Compacta' },
              ]}
            />
          </Opcion>
          <Opcion titulo="Texto más grande" texto="Aumenta el tamaño de todo el texto.">
            <Interruptor etiqueta="Texto más grande" activo={pref.textoGrande} onCambio={(v) => cambiar({ textoGrande: v })} />
          </Opcion>
          <Opcion titulo="Reducir animaciones" texto="Desactiva transiciones y movimientos.">
            <Interruptor etiqueta="Reducir animaciones" activo={pref.reducirMovimiento} onCambio={(v) => cambiar({ reducirMovimiento: v })} />
          </Opcion>
        </section>

        <section className="glass seccion aparecer" style={{ '--i': 2 }}>
          <h2>Mi cuenta</h2>
          <div className="cuenta">
            <span className="avatar grande">{`${user.nombres[0] ?? ''}${user.apellidos[0] ?? ''}`.toUpperCase()}</span>
            <div>
              <strong>{user.nombres} {user.apellidos}</strong>
              <span className="tenue">{user.tipo_identificacion} {user.numero_identificacion}</span>
              <div className="roles">
                {user.roles.map((r) => <span key={r} className="badge b-sin">{r}</span>)}
              </div>
            </div>
          </div>
          <p className="tenue pequeno nota">
            Los datos de la cuenta y los roles los administra la Corporación. Las preferencias de esta página solo
            cambian la apariencia y no afectan a otros usuarios.
          </p>
        </section>

        <section className="glass seccion aparecer" style={{ '--i': 3 }}>
          <h2>Sistema</h2>
          <ul className="sistema-datos">
            <li><span>Inscripciones</span><strong>Importación automática desde Google Forms</strong></li>
            <li><span>Atajo de búsqueda</span><strong><kbd>Ctrl</kbd> + <kbd>K</kbd></strong></li>
            <li><span>Versión</span><strong>Prototipo · Trabajo de grado 2026</strong></li>
          </ul>
        </section>
      </div>
    </>
  )
}
