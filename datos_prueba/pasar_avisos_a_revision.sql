-- =====================================================================
-- Toda respuesta importada debe pasar por revision. Pasa a "revision" las
-- inscripciones que quedaron como "procesada" al importarlas (con avisos o
-- sin ellos), importadas antes de esta regla.
--
-- No toca las que el administrador ya marco como atendidas ni las que se
-- resolvieron al registrar el beneficiario manualmente.
-- Se ejecuta una sola vez.
-- =====================================================================
BEGIN;

UPDATE inscripcion_formulario
SET estado_procesamiento = 'revision',
    error = COALESCE(error, 'Sin observaciones: los datos parecen estar bien. Revísalos y márcala como atendida')
WHERE estado_procesamiento = 'procesada'
  AND (error IS NULL
       OR (error NOT LIKE 'Atendida por el administrador%'
           AND error NOT LIKE 'Resuelta al registrar el beneficiario manualmente%'));

COMMIT;
