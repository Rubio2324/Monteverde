-- =====================================================================
-- Elimina las solicitudes que quedaron guardadas como duplicado por
-- documento (aspirante "nuevo" con un documento que ya estaba registrado),
-- importadas antes de que el sistema dejara de importarlas.
--
-- Incluye las que siguen en revision y las que ya se marcaron como
-- atendidas o descartadas. No toca beneficiarios ni otras inscripciones.
-- Si la respuesta sigue en la hoja, la proxima importacion la vuelve a
-- detectar y la ignora (cuenta como "Documento repetido").
-- Se ejecuta una sola vez. No se puede deshacer despues del COMMIT.
-- =====================================================================
BEGIN;

DELETE FROM inscripcion_formulario
WHERE error LIKE 'Respuesta duplicada:%'
   OR error LIKE 'Duplicado: el documento ya está registrado%'
   OR error LIKE '%Motivo original: Respuesta duplicada:%'
   OR error LIKE '%Motivo original: Duplicado: el documento ya está registrado%';

COMMIT;
