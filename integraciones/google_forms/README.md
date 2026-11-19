# Conexión con Google Forms

El sistema no se conecta al formulario: lee la **hoja de respuestas** que Google
Forms llena automáticamente, con una cuenta de servicio de Google Cloud y
permiso de solo lectura. La importación corre sola cada minuto (variable
`IMPORTACION_AUTOMATICA_SEGUNDOS`) y también se puede lanzar con el botón
"Importar respuestas".

Preguntas y reglas: [`docs/formulario_inscripcion.md`](../../docs/formulario_inscripcion.md).

> Mientras el formulario esté en una cuenta personal, úselo **solo con datos
> ficticios**. Antes de recibir datos reales debe pasar a una cuenta de
> Monte Verde.

## 1. Crear el formulario (Apps Script)

1. Entre a <https://script.google.com> con la cuenta dueña del formulario y
   cree un proyecto nuevo.
2. Pegue el contenido de `crear_formulario.gs` en `Código.gs` y guarde.
3. Si ya tiene el correo de la cuenta de servicio (paso 3), escríbalo en
   `CONFIG.CUENTA_SERVICIO`, y el script le compartirá la hoja automáticamente.
4. Seleccione la función `crearFormulario` y pulse **Ejecutar**. La primera
   vez Google pide autorizar el script.
5. En **Registro de ejecución** quedan el enlace de edición, el enlace para
   responder, la hoja de respuestas y los valores `GOOGLE_SHEET_ID` y
   `GOOGLE_HOJA_RANGO` para el `.env`.

## 2. Agregar a mano la foto y el boletín

Apps Script no puede crear preguntas de "Subir archivo". En el editor del
formulario, al final de la sección **Datos del aspirante** (después de "Nombre
de su preceptor" y antes de "¿El aspirante es menor de edad?"), agregue:

| Título exacto | Tipo | Configuración |
|---|---|---|
| `Foto tipo documento 3x4` | Subir archivo | Solo imágenes · 1 archivo · máx. 10 MB |
| `Último boletín entregado por el colegio` | Subir archivo | PDF e imágenes · 1 archivo · máx. 10 MB |

Los archivos quedan en el Drive del dueño del formulario y en la hoja aparece el
enlace, que el sistema guarda en `persona.foto_url` y `persona.boletin_url`.
Quien responda tendrá que iniciar sesión con una cuenta de Google.

**No cambie los títulos de las preguntas.** Si un título cambia, esa respuesta
deja de importarse hasta actualizar `app/adapters/formulario_mapeo.py`.

## 3. Cuenta de servicio en Google Cloud

1. En <https://console.cloud.google.com> cree un proyecto (por ejemplo,
   `monteverde-prototipo`).
2. En **APIs y servicios → Biblioteca**, habilite **Google Sheets API**.
3. En **IAM y administración → Cuentas de servicio**, cree una cuenta (por
   ejemplo, `lector-inscripciones`). No necesita roles.
4. Dentro de la cuenta, en **Claves → Agregar clave → JSON**, descargue el
   archivo y guárdelo como:
   `credentials/google-service-account.json` (la carpeta está en `.gitignore`;
   **nunca** suba este archivo al repositorio).
5. Comparta la hoja de respuestas con el correo de la cuenta de servicio
   (termina en `iam.gserviceaccount.com`) con permiso de **Lector**, si no lo
   hizo el script.

## 4. Configurar el backend

Instale las dependencias de Google en el entorno virtual y actualice
`requirements.txt`:

```bash
.venv/Scripts/python.exe -m pip install google-auth requests
.venv/Scripts/python.exe -m pip freeze > requirements.txt
```

Agregue al `.env`:

```
FUENTE_INSCRIPCIONES=google
GOOGLE_SHEET_ID=<el id que mostró el script>
GOOGLE_HOJA_RANGO=Respuestas
GOOGLE_CREDENCIALES=credentials/google-service-account.json
IMPORTACION_AUTOMATICA_SEGUNDOS=60
```

Reinicie uvicorn. En la consola debe aparecer
`Importacion automatica activa: cada 60 segundos`, y al llegar respuestas
nuevas, `Importacion automatica: {...}`.

## 5. Probar

1. Responda el formulario con datos ficticios.
2. Espere hasta un minuto, o pulse "Importar respuestas" en el módulo
   **Inscripciones**.
3. La respuesta debe aparecer como `Procesada` y el aspirante en
   **Beneficiarios** con estado Aspirante y sus acudientes vinculados.

Para volver al archivo de prueba, use `FUENTE_INSCRIPCIONES=archivo`.
