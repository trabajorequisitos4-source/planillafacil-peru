# Horarios por vigencia y calendario de asistencia — noviembre de 2026

## Implementado
- Tabla `demo_horarios_vigencias`: clave de trabajador, día semanal, vigencia inicial inclusiva y vigencia final exclusiva, horas y descansos o día no laborable.
- Restricción PostgreSQL GiST impide intervalos superpuestos para un trabajador y día.
- Se migraron 30 horarios ficticios existentes con inicio 2026-11-01 **solamente para esta demo experimental**.
- RPC autenticada `programar_horario_demo` registra nuevas versiones con fecha futura o actual; bloquea modificaciones retroactivas. Registra cambios en auditoría.
- El RPC anterior `configurar_horario_demo` ya no puede invocarse como usuario authenticated; la nueva aplicación lo sustituye.
- Reporte mensual `resumen_asistencia_demo` utiliza la vigencia aplicable **a cada fecha** y no extrapola el horario actual sobre el pasado.
- RPC `calendario_asistencia_demo` muestra estado diario para cada trabajador: registrado, pendiente o sin jornada. Las incidencias anotadas fuera de un día programado también aparecen.
- Frontend: `/demo/jornadas` permite programar la fecha de cambio y muestra horarios del primer día del mes seleccionado. `/demo/calendario-asistencia` muestra matriz de días con leyenda.

## Pruebas de base de datos
- Para noviembre 2026: seis trabajadores, 180 días calendario; 9 con incidencia, 117 jornadas sin registro y 54 días sin jornada o no programados; 2 tardanzas.
- Cambio temporal para Carlos con fecha 2026-12-01: diciembre cambia, noviembre permanece idéntico.
- Se rechaza cambio al pasado.
- Otro usuario autenticado no puede leer versiones, incidencias, ni acceder al calendario del propietario.
- El usuario authenticated no tiene INSERT/UPDATE directos en la tabla versionada, y anon no puede programar horarios.
- Pruebas envueltas en transacción con ROLLBACK. Estado final: 30 versiones iniciales y dos planillas antiguas sin cambios.

## Limitaciones
- No se manejan horarios nocturnos, rotativos o más de un tramo por día.
- Sin un calendario de feriados y reglas específicas de cada régimen, «sin jornada» no equivale a descanso remunerado reconocido.
- Un registro de vacaciones o descanso médico aún es una incidencia declarada, no una certificación ni tratamiento remunerativo.
- La distribución de horarios es **solo una planificación de referencia**; no constituye un T-Registro/PLAME ni control laboral legal completo.
- No se calculan descuentos a partir de registros incompletos.
- El mantenimiento histórico de horarios protege fechas pasadas frente al procedimiento normal; un administrador de base de datos conserva facultades privilegiadas.
