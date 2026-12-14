# Contrato del formulario de inscripción (Google Forms → sistema)

**Estado:** propuesta para validar con la Corporación Monte Verde.
**Versión:** 1.0 · noviembre de 2026
**Modelo de datos de referencia:** ER v3.1

Este documento fija las preguntas del formulario de inscripción y el campo de
la base de datos donde se guarda cada respuesta. El formulario se crea con el
script `integraciones/google_forms/crear_formulario.gs`, que usa estos mismos
títulos (guía de instalación en `integraciones/google_forms/README.md`). **Si se cambia el título de una pregunta en Google Forms, hay que
actualizar también `app/adapters/formulario_mapeo.py`**; de lo contrario esa
respuesta se ignora.

## 1. Flujo

1. La persona responde el formulario y lo envía.
2. Google guarda la respuesta en la hoja de cálculo vinculada (pestaña
   `Respuestas`).
3. El administrador pulsa **Importar respuestas** en el módulo Inscripciones y
   el sistema procesa solo las respuestas nuevas de la hoja. Por decisión de
   Monte Verde no hay importación automática (`IMPORTACION_AUTOMATICA_SEGUNDOS=0`;
   un valor mayor la reactiva cada N segundos).
4. Cada respuesta queda en `inscripcion_formulario` con uno de estos estados:

| Estado | Significado |
|---|---|
| `procesada` | El administrador la revisó y la marcó como atendida. |
| `revision` | **Toda respuesta nueva entra aquí**, aunque llegue sin observaciones ("Sin observaciones: los datos parecen estar bien…"); el beneficiario sí se crea o actualiza. Además indica el motivo cuando hay: cualquier aviso (barrio, programa, EPS o colegio no encontrados, teléfono o correo inválidos, menor sin acudiente…; el beneficiario sí se crea), posible duplicado (el documento es de un acudiente, o alguien con el mismo nombre y fecha de nacimiento tiene otro documento), datos de un "antiguo" que no coinciden con su registro, documento de un acudiente registrado con otro nombre, o datos incoherentes (tipo de documento o respuesta "¿es menor de edad?" que no corresponden a la edad). Cuando lo resuelve, la marca como **atendida** (queda `procesada` y conserva el motivo). |
| `error` | La respuesta no se pudo procesar (no autorizó el tratamiento de datos, documento o fecha inválidos). |
| `duplicada` | Aspirante nuevo con un documento que ya tiene un beneficiario: no se procesó; se guarda solo para consultarla. |
| `descartada` | El administrador la revisó y la cerró. |

## 2. Navegación del formulario

| Sección | Contenido | Siguiente sección |
|---|---|---|
| 1. Autorización | Aviso de privacidad y autorización | "Sí, autorizo" → sección 2 · "No autorizo" → enviar |
| 2. Datos del aspirante | Identificación, contacto, colegio, documentos | "¿El aspirante es menor de edad?" Sí → sección 3 · No → enviar |
| 3. Acudiente principal | Datos y parentesco del acudiente | "¿Desea registrar un segundo acudiente?" Sí → sección 4 · No → enviar |
| 4. Segundo acudiente | Mismos datos que el principal | Enviar |

## 3. Preguntas y destino en la base de datos

Convenciones: **Obl.** = obligatoria. La columna *Clave* es el nombre interno
que usa `formulario_mapeo.py`.

### Sección 1 · Autorización

| # | Título exacto | Tipo | Obl. | Validación / opciones | Clave | Destino |
|---|---|---|---|---|---|---|
| 1 | Autorización de tratamiento de datos personales | Opción múltiple | Sí | Sí, autorizo / No autorizo | `autorizacion` | `persona.autoriza_tratamiento_datos`; la marca temporal de la respuesta queda como prueba en `inscripcion_formulario.fecha_respuesta` |

### Sección 2 · Datos del aspirante

| # | Título exacto | Tipo | Obl. | Validación / opciones | Clave | Destino |
|---|---|---|---|---|---|---|
| 2 | Dentro de Monte Verde, ¿actualmente usted es? | Opción múltiple | Sí | Nuevo / Antiguo | `tipo_registro` | Define si se crea o se actualiza |
| 3 | Programa al que se inscribe | Desplegable | Sí | Mejor Bachiller / Juventus | `programa` | `programa_persona` |
| 4 | Nombres del aspirante | Texto corto | Sí | — | `nombres` | `usuarios.nombres` |
| 5 | Apellidos del aspirante | Texto corto | Sí | — | `apellidos` | `usuarios.apellidos` |
| 6 | Tipo de documento del aspirante | Desplegable | Sí | Tarjeta de identidad / Registro civil / Cédula de ciudadanía / Cédula de extranjería / Permiso por protección temporal (PPT) | `tipo_documento` | `usuarios.tipo_identificacion` (TI, RC, CC, CE, PPT) |
| 7 | Número de documento del aspirante | Texto corto | Sí | Solo dígitos, de 5 a 15 | `documento` | `usuarios.numero_identificacion` (llave) |
| 8 | Fecha de nacimiento del aspirante | Fecha | Sí | Con año | `fecha_nacimiento` | `persona.fecha_nacimiento` |
| 9 | Teléfono de contacto del aspirante | Texto corto | No | 10 dígitos | `telefono` | `persona.telefono` |
| 10 | Correo electrónico del aspirante | Texto corto | No | Formato de correo | `correo` | `persona.correo` |
| 11 | Dirección de residencia | Texto corto | Sí | — | `direccion` | `persona.direccion` |
| 12 | Localidad donde vive | Desplegable | Sí | Las 20 localidades de Bogotá | `localidad` | Se usa para ubicar el barrio |
| 13 | Barrio donde vive | Texto corto | Sí | — | `barrio` | `persona.id_barrio` si existe en el catálogo; si no, queda en `observaciones` con aviso |
| 14 | Estrato socioeconómico | Desplegable | No | 1 a 6 | `estrato` | `persona.estrato_socioeconomico` |
| 15 | EPS del aspirante | Opción múltiple | No | Catálogo de EPS + "Otra" | `eps` | `persona.id_eps` si existe en el catálogo |
| 16 | Grado que cursa actualmente | Desplegable | Sí | Sexto a Undécimo / Ya terminó el bachillerato | `grado` | `persona.grado` |
| 17 | Colegio del que proviene | Opción múltiple | Sí | Catálogo de instituciones + "Otro" | `colegio` | `persona.id_institucion` si existe; si no, en `observaciones` con aviso |
| 18 | ¿Qué religión profesa? | Opción múltiple | No | Catálogo de religiones | `religion` | `persona.id_religion` |
| 19 | Si es católico, ¿qué sacramentos ha recibido? | Casillas | No | Bautismo / Primera comunión / Ninguno | `sacramentos` | `persona.bautizado`, `persona.primera_comunion` |
| 20 | Nombre de su preceptor | Desplegable | No | "Ninguno" + preceptores activos | `preceptor` | `preceptor_persona` |
| 21 | Foto tipo documento 3x4 | Subir archivo* | No | 1 imagen, máx. 10 MB | `foto` | `persona.foto_url` (enlace de Drive) |
| 22 | Último boletín entregado por el colegio | Subir archivo* | No | 1 archivo PDF o imagen, máx. 10 MB | `boletin` | `persona.boletin_url` (enlace de Drive) |
| 23 | ¿El aspirante es menor de edad? | Opción múltiple | Sí | Sí / No | — | Solo navegación; no se guarda |

\* Google Forms no permite crear preguntas de "Subir archivo" con Apps Script.
Las preguntas 21 y 22 se agregan a mano después de ejecutar el script (ver
`integraciones/google_forms/README.md`). Subir archivos obliga a quien
responde a iniciar sesión con una cuenta de Google, y los archivos quedan en el
Drive del dueño del formulario.

### Sección 3 · Acudiente principal

| # | Título exacto | Tipo | Obl. | Validación / opciones | Clave | Destino |
|---|---|---|---|---|---|---|
| 24 | Parentesco del acudiente principal | Desplegable | Sí | Madre / Padre / Abuelo(a) / Tío(a) / Hermano(a) / Otro familiar / Tutor legal | `acudiente1_parentesco` | `acudiente_persona.vinculo` |
| 25 | Nombres del acudiente principal | Texto corto | Sí | — | `acudiente1_nombres` | `usuarios.nombres` |
| 26 | Apellidos del acudiente principal | Texto corto | Sí | — | `acudiente1_apellidos` | `usuarios.apellidos` |
| 27 | Tipo de documento del acudiente principal | Desplegable | Sí | Cédula de ciudadanía / Cédula de extranjería / Permiso por protección temporal (PPT) / Pasaporte | `acudiente1_tipo_documento` | `usuarios.tipo_identificacion` |
| 28 | Número de documento del acudiente principal | Texto corto | Sí | Solo dígitos, de 5 a 15 | `acudiente1_documento` | `usuarios.numero_identificacion` |
| 29 | Teléfono del acudiente principal | Texto corto | Sí | 10 dígitos | `acudiente1_telefono` | `acudiente.telefono` |
| 30 | Correo electrónico del acudiente principal | Texto corto | No | Formato de correo | `acudiente1_correo` | `acudiente.correo` |
| 31 | Ocupación del acudiente principal | Texto corto | No | — | `acudiente1_ocupacion` | `acudiente.ocupacion` |
| 32 | Estado civil del acudiente principal | Desplegable | No | Soltero(a) / Casado(a) / Unión libre / Separado(a) / Divorciado(a) / Viudo(a) | `acudiente1_estado_civil` | `acudiente.estado_civil` |
| 33 | Nivel escolar del acudiente principal | Desplegable | No | Ninguno / Primaria / Bachillerato / Técnico / Tecnólogo / Profesional / Posgrado | `acudiente1_nivel_escolar` | `acudiente.nivel_escolar` |
| 34 | ¿Desea registrar un segundo acudiente? | Opción múltiple | Sí | Sí / No | — | Solo navegación; no se guarda |

### Sección 4 · Segundo acudiente

Las mismas preguntas 24 a 33, con "del segundo acudiente" en lugar de "del
acudiente principal" (claves `acudiente2_*`).

## 4. Reglas que aplica el sistema al importar

1. **Autorización:** si no se autorizó el tratamiento de datos, la respuesta
   queda en `error`, no se crea nada en el sistema y de la respuesta solo se
   conserva la marca temporal (los demás datos se descartan).
2. **Duplicados (aspirante nuevo):** el sistema nunca los admite por su cuenta.
   - **Documento repetido:** si el documento ya es de un beneficiario, la
     respuesta **no se procesa** (dos personas no pueden tener el mismo
     documento): queda en estado `duplicada`, solo para consultarla, sin crear
     ni modificar nada y sin pedir revisión. Se puede descartar.
   - Si el documento es de un acudiente u otro usuario, pasa a `revision`
     (puede ser la misma persona adulta inscribiéndose).
   - Si ya existe alguien con el mismo nombre y fecha de nacimiento pero otro
     documento, pasa a `revision` como "posible duplicado" (p. ej. pasó de TI
     a CC). En estos casos no se crea ni se modifica nada.
3. **Aspirante antiguo:** solo se actualizan teléfono, correo, dirección,
   barrio, colegio y grado, y **solo si los nombres, los apellidos y la fecha
   de nacimiento coinciden** con el registro existente. Si no coinciden, pasa a
   `revision` sin modificar nada. Así se evita que alguien cambie los datos de
   otra persona escribiendo su documento.
4. **Acudiente existente:** si el documento del acudiente ya está registrado
   (por ejemplo, porque tiene otro hijo inscrito), se reutiliza **solo si el
   nombre coincide**. Si no coincide, el beneficiario se crea, pero ese
   acudiente no se vincula y la respuesta pasa a `revision`.
5. **Menor sin acudiente:** el beneficiario se crea con un aviso. Por la regla
   ya existente, no se podrá admitir hasta que tenga un acudiente vinculado.
6. **Catálogos:** barrio, colegio, religión y EPS se buscan por nombre (sin
   tildes ni mayúsculas). Si no se encuentran, el dato queda en
   `observaciones` y la respuesta se marca con un aviso.
   **Colegios:** las opciones de la pregunta "Colegio del que proviene" se
   mantienen a mano en Google Forms. En la vista **Colegios** el botón
   "Copiar lista para el formulario" copia los nombres del catálogo, uno por
   línea, para pegarlos como opciones. Los colegios que llegan en el formulario
   y no están en el catálogo aparecen en esa vista para crearlos o asignarlos a
   uno existente; al hacerlo, sus beneficiarios quedan con el colegio. Si se
   cambia el nombre de un colegio en el sistema, hay que cambiarlo también en
   el formulario.
   **Preceptores:** igual que los colegios. La pregunta "Nombre de su
   preceptor" se mantiene a mano; en **Profesores** el botón "Copiar
   preceptores para el formulario" copia "Ninguno" y los preceptores activos.
   Los nombres elegidos en el formulario que no son un preceptor registrado
   aparecen ahí para registrarlos o indicar que son un profesor existente; los
   beneficiarios que lo eligieron quedan con ese preceptor. El preceptor
   también se asigna, cambia o quita a mano desde la ficha del beneficiario o
   la del profesor (el anterior queda en el historial con fecha de fin).

7. **Coherencia de los datos:** el beneficiario sí se crea como aspirante, pero
   la respuesta pasa a `revision` con la observación correspondiente si:
   - el tipo de documento no corresponde a la edad (registro civil hasta los
     6 años, tarjeta de identidad de 7 a 17, cédula de ciudadanía desde los 18),
   - la respuesta a "¿El aspirante es menor de edad?" no coincide con la edad
     calculada a partir de la fecha de nacimiento, o
   - marca primera comunión sin bautismo.
   Google Forms no permite validar una pregunta contra otra, por eso esta
   revisión la hace el sistema. Las mismas reglas (`app/services/coherencia.py`)
   se aplican al registro y la edición manual, donde no se deja guardar hasta
   corregirlas; al registrar desde una inscripción aparecen en el aviso
   "Completa estos datos a mano", y la ficha de un beneficiario incoherente
   muestra el aviso "Hay datos que no cuadran".
8. **Documentos de identidad:** el número debe cumplir la longitud de su
   tipo (`app/schemas/validadores.py`, igual en todo el sistema):
   registro civil y tarjeta de identidad 10 u 11 dígitos (NUIP de 10; NIP
   antiguo de 11), cédula de ciudadanía 3 a 10 dígitos, cédula de extranjería
   3 a 7, PPT 3 a 8, pasaporte 5 a 16 letras o números. Se ignoran espacios,
   puntos y guiones. Si el documento del aspirante no cumple, la respuesta
   queda `error`; si es el de un acudiente, no se vincula y queda el aviso.
9. **Teléfonos:** se aceptan solo números (7 a 15 dígitos, `+` opcional); si
   trae letras se importa sin el teléfono y con un aviso.
10. **Respuestas editadas:** el formulario no permite editar respuestas después
   de enviarlas, porque el sistema importa cada respuesta una sola vez.

## 5. Pendientes de validar con Monte Verde

- Texto definitivo del aviso de privacidad (la versión del script es
  provisional). La religión y los sacramentos son datos sensibles según la
  Ley 1581 de 2012: el aviso debe indicar que responderlos es opcional, y esas
  preguntas no son obligatorias.
- Lista real de colegios, preceptores y EPS (hoy son los del catálogo de
  prueba). Deben coincidir con las tablas `institucion`, `profesor`
  (con `es_preceptor`) y `eps`.
- Rango de grados de cada programa.
- Si los aspirantes mayores de edad deben registrar un acudiente o un contacto
  de emergencia.
- Preguntas nuevas respecto al formulario anterior: programa, estrato, EPS,
  tipo de documento del acudiente, apellidos del acudiente por separado,
  estado civil y nivel escolar de cada acudiente.
- Cuenta dueña del formulario: por ahora es una cuenta personal del equipo,
  solo para la demostración con datos ficticios. Debe pasar a una cuenta de
  Monte Verde antes de recibir datos reales.
