import { useAuth } from '../auth'
import { Icono } from '../components/Iconos'
import { Paisaje } from '../components/Paisaje'
import { Titulo } from '../components/UI'
import { useIndicador, transicionTema } from '../hooks'
import { usePreferencias } from '../preferencias'

const ACENTOS = [
  { valor: 'verde', nombre: 'Monteverde' },
  { valor: 'azul', nombre: 'Azul' },
  { valor: 'violeta', nombre: 'Violeta' },
  { valor: 'ambar', nombre: 'Ámbar' },
  { valor: 'coral', nombre: 'Coral' },
]

function Segmentado({ valor, opciones, onCambio, etiqueta }) {
  const ref = useIndicador('[aria-checked="true"]', [valor])
  return (
    <div className="segmentado con-indicador" role="radiogroup" aria-label={etiqueta} ref={ref}>
      <span className="indicador" aria-hidden="true" />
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

function Paneles() {
  return (
    <>
      <span className="mini-panel p1" />
      <span className="mini-panel p2" />
      <span className="mini-panel p3" />
    </>
  )
}

// Vista previa del fondo elegido con un tema dado
function Escena({ tema, fondo }) {
  return (
    <div className="mitad" data-tema={tema}>
      {fondo === 'paisaje' && <Paisaje mini />}
      {fondo === 'aurora' && <span className="mini-aurora" />}
      {fondo === 'liso' && <span className="mini-liso" />}
      <Paneles />
    </div>
  )
}

function TarjetaOpcion({ activa, onClick, icono, nombre, children }) {
  return (
    <button type="button" role="radio" aria-checked={activa} className={`tarjeta-opcion${activa ? ' activa' : ''}`} onClick={onClick}>
      <span className="miniatura dividida">{children}</span>
      <span className="tarjeta-opcion-nombre">
        {icono && <Icono nombre={icono} />}
        {nombre}
      </span>
    </button>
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
  const { pref, cambiar, restablecer, tema } = usePreferencias()

  return (
    <>
      <div className="cabecera">
        <div>
          <Titulo>Preferencias</Titulo>
          <p>Ajusta cómo se ve y se comporta el sistema. Los cambios se aplican al instante y se guardan para tu usuario en este equipo.</p>
        </div>
        <button className="btn-suave" onClick={restablecer}>
          <Icono nombre="refresh" /> Restablecer
        </button>
      </div>

      <div className="preferencias">
        <section className="glass seccion aparecer" style={{ '--i': 0 }}>
          <h2>Apariencia</h2>
          <div className="opcion-bloque">
            <div className="opcion-texto">
              <strong>Tema</strong>
              <span>Vidrio ahumado al atardecer o vidrio claro de mañana.</span>
            </div>
            <div className="tarjetas-opcion" role="radiogroup" aria-label="Tema">
              <TarjetaOpcion activa={pref.tema === 'oscuro'} onClick={(e) => transicionTema(e, () => cambiar({ tema: 'oscuro' }))} icono="moon" nombre="Atardecer">
                <Escena tema="oscuro" fondo={pref.fondo} />
              </TarjetaOpcion>
              <TarjetaOpcion activa={pref.tema === 'claro'} onClick={(e) => transicionTema(e, () => cambiar({ tema: 'claro' }))} icono="sun" nombre="Mañana">
                <Escena tema="claro" fondo={pref.fondo} />
              </TarjetaOpcion>
              <TarjetaOpcion activa={pref.tema === 'sistema'} onClick={(e) => transicionTema(e, () => cambiar({ tema: 'sistema' }))} icono="settings" nombre="Según el sistema">
                <Escena tema="oscuro" fondo={pref.fondo} />
                <div className="mitad derecha"><Escena tema="claro" fondo={pref.fondo} /></div>
              </TarjetaOpcion>
            </div>
          </div>
          <div className="opcion-bloque">
            <div className="opcion-texto">
              <strong>Fondo</strong>
              <span>La imagen que se ve detrás de los paneles de vidrio.</span>
            </div>
            <div className="tarjetas-opcion" role="radiogroup" aria-label="Fondo">
              {[
                ['paisaje', 'Montañas'],
                ['aurora', 'Aurora'],
                ['liso', 'Liso'],
              ].map(([valor, nombre]) => (
                <TarjetaOpcion key={valor} activa={pref.fondo === valor} onClick={() => cambiar({ fondo: valor })} nombre={nombre}>
                  <Escena tema={tema} fondo={valor} />
                </TarjetaOpcion>
              ))}
            </div>
          </div>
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
            <li><span>Inscripciones</span><strong>Importación desde Google Forms con el botón «Importar respuestas»</strong></li>
            <li><span>Atajo de búsqueda</span><strong><kbd>Ctrl</kbd> + <kbd>K</kbd></strong></li>
            <li><span>Versión</span><strong>Prototipo · Trabajo de grado 2026</strong></li>
          </ul>
        </section>
      </div>
    </>
  )
}
