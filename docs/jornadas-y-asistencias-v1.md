# Jornadas y asistencia — avance funcional 2026-11-29

## Módulos preparados
- `/demo/jornadas` (pantalla nueva): horario semanal, descanso intermedio y cobertura mensual de registros.
- `/demo/asistencias`: reporte y captura de incidencia diaria.
- `/demo/auditoria-asistencia`: consulta los últimos 100 cambios de horarios e incidencias.
- Enlace desde `/demo/planillas`.

## Datos ficticios de muestra cargados
- Seis trabajadores de la demo de prueba.
- Horarios lunes-viernes, 8 horas efectivas por día y 60 minutos de descanso. Se muestran turnos de ejemplo 08:00–17:00, 09:00–18:00 y 10:00–19:00 según trabajador.
- 30 jornadas semanales; 30 eventos de auditoría de alta.
- Nueve incidencias ficticias de noviembre de 2026: asistencias, tardanzas, inasistencia, permiso, descanso médico y vacaciones. Todas las notas indican ejemplo de prueba.
- La base conservó 2 planillas preexistentes y 7 detalles; ningún salario o snapshot fue modificado.

## Resultados de pruebas en Supabase
- Configurar un día y corregir el horario crea auditoría.
- La jornada nocturna (22:00–06:00) es rechazada porque no está modelada todavía.
- La captura de incidencias rechaza fechas anteriores al ingreso y minutos negativos.
- El reporte distingue 126 días programados, 9 con registro y 117 sin registro; 2 tardanzas, 35 minutos, 1008 horas programadas.
- Prueba de otro usuario autenticado: no puede consultar horarios, auditoría ni incidencias de la demo, ni ejecutar su reporte.
- Sin `INSERT` directo para usuarios autenticados en la tabla de horarios; `anon` no puede ejecutar RPCs de jornadas o reporte.
- Las transacciones de pruebas se revirtieron. La carga ficticia de 30 horarios y 9 incidencias sí quedó persistida para mostrarla.

## Limitaciones
- **Sin registro no significa inasistencia.** No se calculan descuentos por ausencia o tardanza.
- Horarios de referencia: una entrada, una salida y descanso dentro del mismo día; sin turnos nocturnos, rotaciones, trabajo remoto o feriados modelados.
- Jornada semanal modelo, no historial versionado por fecha de vigencia; cambios posteriores pueden modificar reportes descriptivos de meses anteriores. No usarlos como fuente de planillas históricas.
- Las incidencias requieren verificación de sustento laboral antes de generar montos.
- Revisión técnica por GitHub Actions: flujo `Frontend CI` configurado para npm ci, lint y build. Consultar ejecución final para confirmar estado.
- Esta rama sigue en PR borrador hasta revisar seguridad y completar el modelo jurídico-laboral.
