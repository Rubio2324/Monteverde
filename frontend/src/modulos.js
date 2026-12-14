// Modulos del sistema. Cada rol ve solo los suyos (hoy: Administrador).
export const MODULOS = [
  {
    ruta: '/beneficiarios',
    titulo: 'Beneficiarios',
    descripcion: 'Fichas, estados, historial y acudientes.',
    icono: 'users',
    grupo: 'Gestion',
    contador: 'revision',
    roles: ['Administrador'],
  },
  {
    ruta: '/acudientes',
    titulo: 'Acudientes',
    descripcion: 'Acudientes y los beneficiarios a su cargo.',
    icono: 'familia',
    grupo: 'Gestion',
    roles: ['Administrador'],
  },
  {
    ruta: '/inscripciones',
    titulo: 'Inscripciones',
    descripcion: 'Respuestas del formulario y su revisión.',
    icono: 'inbox',
    grupo: 'Gestion',
    contador: 'pendientes',
    roles: ['Administrador'],
  },
  {
    ruta: '/profesores',
    titulo: 'Profesores',
    descripcion: 'Profesores, sus cursos y los beneficiarios que acompañan.',
    icono: 'profesor',
    grupo: 'Gestion',
    roles: ['Administrador'],
  },
  {
    ruta: '/colegios',
    titulo: 'Colegios',
    descripcion: 'Colegios de procedencia, sus contactos y beneficiarios.',
    icono: 'colegio',
    grupo: 'Gestion',
    roles: ['Administrador'],
  },
  {
    ruta: '/cursos',
    titulo: 'Cursos',
    descripcion: 'Oferta académica y matrículas.',
    icono: 'book',
    grupo: 'Gestion',
    roles: ['Administrador'],
  },
  {
    ruta: '/auditoria',
    titulo: 'Auditoría',
    descripcion: 'Trazabilidad de todas las acciones.',
    icono: 'shield',
    grupo: 'Control',
    roles: ['Administrador'],
  },
]

export const modulosDe = (roles) =>
  MODULOS.filter((m) => m.roles.some((r) => roles.includes(r)))

// Nombres para la ruta de migas (barra superior)
export const NOMBRES_RUTA = {
  beneficiarios: 'Beneficiarios',
  acudientes: 'Acudientes',
  inscripciones: 'Inscripciones',
  cursos: 'Cursos',
  colegios: 'Colegios',
  profesores: 'Profesores',
  auditoria: 'Auditoría',
  preferencias: 'Preferencias',
  guia: 'Guía del sistema',
  nuevo: 'Nuevo',
  editar: 'Editar',
}
