-- =====================================================================
-- Limpia los datos de operacion para volver a probar el sistema desde cero.
--
-- BORRA: beneficiarios, acudientes y sus cuentas de usuario, historial de
--        estados, programas de cada beneficiario, matriculas, asistencias,
--        entregables, inscripciones importadas del formulario y la auditoria.
-- CONSERVA: roles y permisos, catalogos (barrios, EPS, religiones,
--        instituciones, profesiones), programas, cursos, el administrador
--        y los profesores.
--
-- Solo para el entorno de pruebas. No se puede deshacer despues del COMMIT.
-- Antes de ejecutarlo: detener el backend y vaciar la hoja de respuestas
-- del formulario; si no, la importacion automatica vuelve a crear todo.
-- =====================================================================
BEGIN;

-- Cuentas que se van a borrar: las de beneficiarios y acudientes,
-- excepto si la misma persona es administrador o profesor
CREATE TEMP TABLE usuarios_a_borrar ON COMMIT DROP AS
    (SELECT numero_identificacion FROM persona
     UNION
     SELECT numero_identificacion FROM acudiente)
    EXCEPT
    (SELECT numero_identificacion FROM administrador
     UNION
     SELECT numero_identificacion FROM profesor);

-- Datos de beneficiarios y acudientes (y sus contadores de id vuelven a 1)
TRUNCATE
    asistencia,
    entregable,
    curso_persona,
    preceptor_persona,
    programa_persona,
    estado_persona,
    redes_sociales,
    acudiente_persona,
    persona,
    acudiente,
    inscripcion_formulario,
    auditoria
RESTART IDENTITY;

-- Cuentas de usuario de esas personas
DELETE FROM refresh_tokens WHERE numero_identificacion IN (SELECT numero_identificacion FROM usuarios_a_borrar);
DELETE FROM usuario_rol    WHERE numero_identificacion IN (SELECT numero_identificacion FROM usuarios_a_borrar);
DELETE FROM usuarios       WHERE numero_identificacion IN (SELECT numero_identificacion FROM usuarios_a_borrar);

-- Opcional: quitar el guion del inicio de la linea siguiente para borrar tambien los cursos
-- TRUNCATE curso RESTART IDENTITY CASCADE;

COMMIT;

-- Verificacion: todo en 0 menos usuarios (administrador y profesores)
SELECT 'persona' AS tabla, count(*) FROM persona
UNION ALL SELECT 'acudiente', count(*) FROM acudiente
UNION ALL SELECT 'inscripcion_formulario', count(*) FROM inscripcion_formulario
UNION ALL SELECT 'curso_persona', count(*) FROM curso_persona
UNION ALL SELECT 'auditoria', count(*) FROM auditoria
UNION ALL SELECT 'curso', count(*) FROM curso
UNION ALL SELECT 'usuarios', count(*) FROM usuarios;
