/**
 * Crea el formulario de inscripción de la Corporación Monte Verde y su hoja de
 * respuestas vinculada, con los títulos exactos que espera el sistema
 * (ver docs/formulario_inscripcion.md y app/adapters/formulario_mapeo.py).
 *
 * Uso: pegar este archivo en un proyecto nuevo de https://script.google.com,
 * ajustar CONFIG y ejecutar la función crearFormulario(). Cada ejecución crea
 * un formulario y una hoja nuevos; no modifica los anteriores.
 *
 * Importante: Apps Script no puede crear preguntas de "Subir archivo". La foto
 * y el boletín se agregan a mano después (ver README.md de esta carpeta).
 */

const CONFIG = {
  TITULO: 'Inscripción Corporación Monte Verde',
  NOMBRE_HOJA: 'Respuestas',
  // Correo de la cuenta de servicio de Google Cloud que leerá la hoja.
  // Si se deja vacío, hay que compartir la hoja a mano como lector.
  CUENTA_SERVICIO: '',
  // Estas listas deben coincidir con los catálogos de la base de datos.
  PROGRAMAS: ['Mejor Bachiller', 'Juventus'],
  COLEGIOS: [
    'Colegio Argelia IED',
    'Colegio Jaime Garzon Forero IED',
    'Colegio Miravalle IED',
    'Colegio La Giralda IED',
    'Colegio Las Margaritas IED',
    'Colegio Jorge Isaacs IED',
    'Colegio Laurel de Cera IED',
    'Colegio El Nogal IED',
  ],
  EPS: ['Sanitas', 'Compensar', 'Nueva EPS', 'Sura', 'Famisanar', 'Salud Total'],
  RELIGIONES: ['Católica', 'Cristiana', 'Judía', 'Agnóstico', 'Ateo', 'Otra'],
  PRECEPTORES: ['Profesor Prueba'],
  GRADOS: ['Sexto', 'Séptimo', 'Octavo', 'Noveno', 'Décimo', 'Undécimo', 'Ya terminó el bachillerato'],
};

const LOCALIDADES = [
  'Usaquén', 'Chapinero', 'Santa Fe', 'San Cristóbal', 'Usme', 'Tunjuelito',
  'Bosa', 'Kennedy', 'Fontibón', 'Engativá', 'Suba', 'Barrios Unidos',
  'Teusaquillo', 'Los Mártires', 'Antonio Nariño', 'Puente Aranda',
  'La Candelaria', 'Rafael Uribe Uribe', 'Ciudad Bolívar', 'Sumapaz',
];

const PARENTESCOS = ['Madre', 'Padre', 'Abuelo(a)', 'Tío(a)', 'Hermano(a)', 'Otro familiar', 'Tutor legal'];
const DOCUMENTOS_ASPIRANTE = [
  'Tarjeta de identidad', 'Registro civil', 'Cédula de ciudadanía',
  'Cédula de extranjería', 'Permiso por protección temporal (PPT)',
];
const DOCUMENTOS_ACUDIENTE = [
  'Cédula de ciudadanía', 'Cédula de extranjería',
  'Permiso por protección temporal (PPT)', 'Pasaporte',
];
const ESTADOS_CIVILES = ['Soltero(a)', 'Casado(a)', 'Unión libre', 'Separado(a)', 'Divorciado(a)', 'Viudo(a)'];
const NIVELES_ESCOLARES = ['Ninguno', 'Primaria', 'Bachillerato', 'Técnico', 'Tecnólogo', 'Profesional', 'Posgrado'];

// TEXTO PROVISIONAL: debe reemplazarse por el aviso de privacidad oficial de Monte Verde.
const AVISO =
  'La Corporación Monte Verde, como responsable del tratamiento, recolecta estos datos ' +
  'para gestionar la inscripción y la participación del aspirante en sus programas, ' +
  'conforme a la Ley 1581 de 2012 y sus decretos reglamentarios. Usted puede conocer, ' +
  'actualizar, rectificar y suprimir sus datos, y revocar esta autorización. ' +
  'Las preguntas sobre religión y sacramentos son datos sensibles: responderlas es opcional. ' +
  'Si el aspirante es menor de edad, este formulario debe diligenciarlo o autorizarlo ' +
  'su padre, madre o representante legal.';

function digitos(min, max, ayuda) {
  return FormApp.createTextValidation()
    .setHelpText(ayuda)
    .requireTextMatchesPattern('^[0-9]{' + min + ',' + max + '}$')
    .build();
}

function correo() {
  return FormApp.createTextValidation()
    .setHelpText('Escriba un correo electrónico válido.')
    .requireTextIsEmail()
    .build();
}

function texto(form, titulo, obligatorio, validacion) {
  const item = form.addTextItem().setTitle(titulo).setRequired(obligatorio);
  if (validacion) item.setValidation(validacion);
  return item;
}

function lista(form, titulo, opciones, obligatorio) {
  return form.addListItem().setTitle(titulo).setChoiceValues(opciones).setRequired(obligatorio);
}

function opciones(form, titulo, valores, obligatorio, conOtro) {
  const item = form.addMultipleChoiceItem().setTitle(titulo).setChoiceValues(valores).setRequired(obligatorio);
  if (conOtro) item.showOtherOption(true);
  return item;
}

function agregarAcudiente(form, sufijo) {
  lista(form, 'Parentesco ' + sufijo, PARENTESCOS, true);
  texto(form, 'Nombres ' + sufijo, true);
  texto(form, 'Apellidos ' + sufijo, true);
  lista(form, 'Tipo de documento ' + sufijo, DOCUMENTOS_ACUDIENTE, true);
  texto(form, 'Número de documento ' + sufijo, true, digitos(5, 15, 'Solo números, sin puntos ni espacios.'));
  texto(form, 'Teléfono ' + sufijo, true, digitos(10, 10, 'Escriba los 10 dígitos, sin espacios.'));
  texto(form, 'Correo electrónico ' + sufijo, false, correo());
  texto(form, 'Ocupación ' + sufijo, false);
  lista(form, 'Estado civil ' + sufijo, ESTADOS_CIVILES, false);
  lista(form, 'Nivel escolar ' + sufijo, NIVELES_ESCOLARES, false);
}

function crearFormulario() {
  const form = FormApp.create(CONFIG.TITULO);
  form
    .setDescription(
      'Formulario de inscripción a los programas de la Corporación Monte Verde. ' +
      'Los campos marcados con * son obligatorios.'
    )
    .setProgressBar(true)
    .setCollectEmail(false)
    .setLimitOneResponsePerUser(false)
    // El sistema importa cada respuesta una sola vez: no se permiten ediciones.
    .setAllowResponseEdits(false)
    .setConfirmationMessage(
      'Gracias. Recibimos la inscripción; la Corporación Monte Verde se comunicará con ustedes.'
    );

  // ---------- Sección 1: autorización ----------
  const autorizacion = form
    .addMultipleChoiceItem()
    .setTitle('Autorización de tratamiento de datos personales')
    .setHelpText(AVISO)
    .setRequired(true);

  // ---------- Sección 2: aspirante ----------
  const paginaAspirante = form.addPageBreakItem().setTitle('Datos del aspirante');
  opciones(form, 'Dentro de Monte Verde, ¿actualmente usted es?', ['Nuevo', 'Antiguo'], true);
  lista(form, 'Programa al que se inscribe', CONFIG.PROGRAMAS, true);
  texto(form, 'Nombres del aspirante', true);
  texto(form, 'Apellidos del aspirante', true);
  lista(form, 'Tipo de documento del aspirante', DOCUMENTOS_ASPIRANTE, true);
  texto(form, 'Número de documento del aspirante', true, digitos(5, 15, 'Solo números, sin puntos ni espacios.'));
  form.addDateItem().setTitle('Fecha de nacimiento del aspirante').setIncludesYear(true).setRequired(true);
  texto(form, 'Teléfono de contacto del aspirante', false, digitos(10, 10, 'Escriba los 10 dígitos, sin espacios.'));
  texto(form, 'Correo electrónico del aspirante', false, correo());
  texto(form, 'Dirección de residencia', true);
  lista(form, 'Localidad donde vive', LOCALIDADES, true);
  texto(form, 'Barrio donde vive', true);
  lista(form, 'Estrato socioeconómico', ['1', '2', '3', '4', '5', '6'], false);
  opciones(form, 'EPS del aspirante', CONFIG.EPS, false, true);
  lista(form, 'Grado que cursa actualmente', CONFIG.GRADOS, true);
  opciones(form, 'Colegio del que proviene', CONFIG.COLEGIOS, true, true);
  opciones(form, '¿Qué religión profesa?', CONFIG.RELIGIONES, false);
  form
    .addCheckboxItem()
    .setTitle('Si es católico, ¿qué sacramentos ha recibido?')
    .setChoiceValues(['Bautismo', 'Primera comunión', 'Ninguno']);
  lista(form, 'Nombre de su preceptor', ['Ninguno'].concat(CONFIG.PRECEPTORES), false)
    .setHelpText('Si es aspirante nuevo, seleccione "Ninguno".');
  // Aquí se agregan a mano: "Foto tipo documento 3x4" y
  // "Último boletín entregado por el colegio" (Subir archivo).
  const menor = form.addMultipleChoiceItem().setTitle('¿El aspirante es menor de edad?').setRequired(true);

  // ---------- Sección 3: acudiente principal ----------
  const paginaAcudiente1 = form
    .addPageBreakItem()
    .setTitle('Acudiente principal')
    .setHelpText('Padre, madre o persona responsable del aspirante.');
  agregarAcudiente(form, 'del acudiente principal');
  const segundo = form.addMultipleChoiceItem().setTitle('¿Desea registrar un segundo acudiente?').setRequired(true);

  // ---------- Sección 4: segundo acudiente ----------
  const paginaAcudiente2 = form.addPageBreakItem().setTitle('Segundo acudiente');
  agregarAcudiente(form, 'del segundo acudiente');

  // ---------- Navegación entre secciones ----------
  autorizacion.setChoices([
    autorizacion.createChoice('Sí, autorizo', paginaAspirante),
    autorizacion.createChoice('No autorizo', FormApp.PageNavigationType.SUBMIT),
  ]);
  menor.setChoices([
    menor.createChoice('Sí', paginaAcudiente1),
    menor.createChoice('No', FormApp.PageNavigationType.SUBMIT),
  ]);
  segundo.setChoices([
    segundo.createChoice('Sí', paginaAcudiente2),
    segundo.createChoice('No', FormApp.PageNavigationType.SUBMIT),
  ]);

  // ---------- Hoja de respuestas ----------
  const hoja = SpreadsheetApp.create(CONFIG.TITULO + ' (respuestas)');
  // Locale y zona fijos para que fechas y marcas temporales lleguen como dd/mm/aaaa.
  hoja.setSpreadsheetLocale('es_CO');
  hoja.setSpreadsheetTimeZone('America/Bogota');
  form.setDestination(FormApp.DestinationType.SPREADSHEET, hoja.getId());
  SpreadsheetApp.flush();
  Utilities.sleep(2000);

  const vinculada = hoja.getSheets().find((h) => h.getFormUrl());
  if (vinculada) {
    vinculada.setName(CONFIG.NOMBRE_HOJA);
    hoja.getSheets()
      .filter((h) => h.getSheetId() !== vinculada.getSheetId())
      .forEach((h) => hoja.deleteSheet(h));
  } else {
    Logger.log('AVISO: no se encontró la pestaña vinculada; renómbrela a "%s".', CONFIG.NOMBRE_HOJA);
  }

  if (CONFIG.CUENTA_SERVICIO) {
    try {
      DriveApp.getFileById(hoja.getId()).addViewer(CONFIG.CUENTA_SERVICIO);
    } catch (e) {
      Logger.log('No se pudo compartir con la cuenta de servicio: %s', e);
    }
  }

  Logger.log('Formulario (edición): %s', form.getEditUrl());
  Logger.log('Formulario (enlace para responder): %s', form.getPublishedUrl());
  Logger.log('Hoja de respuestas: %s', hoja.getUrl());
  Logger.log('GOOGLE_SHEET_ID=%s', hoja.getId());
  Logger.log('GOOGLE_HOJA_RANGO=%s', CONFIG.NOMBRE_HOJA);
}
