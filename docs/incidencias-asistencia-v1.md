# Incidencias de asistencia — fase de captura segura

Implementado el 29/11/2026 en proyecto Supabase PlanillaFacil.

## Alcance
- Tabla `public.demo_incidencias_asistencia`, una incidencia por trabajador y fecha.
- Tipos: `ASISTENCIA`, `INASISTENCIA`, `TARDANZA`, `PERMISO`, `DESCANSO_MEDICO`, `VACACIONES`.
- Campos: trabajador, fecha, tipo, minutos de tardanza (solo TARDANZA), observación de hasta 500 caracteres.
- Si se vuelve a guardar la misma fecha se corrige el registro previo; ambos estados quedan en `public.demo_incidencias_asistencia_auditoria`, sin acceso directo a escritura desde clientes.
- El endpoint RPC `registrar_incidencia_asistencia_demo` verifica usuario dueño del demo, vigencia de prueba, pertenencia del trabajador, fecha no anterior al ingreso y consistencia del tipo.
- RLS SELECT limita la lectura al dueño; SELECT de auditoría igualmente restringido.
- No se calcula salario ni descuento. **Ausencia de registro no equivale a asistencia.**

## Pruebas realizadas
Se registró y corrigió temporalmente una incidencia; se verificaron dos eventos de auditoría. Se rechazaron fecha anterior al ingreso y minutos negativos. Un usuario ajeno no pudo modificar el demo. Se comprobó que el rol authenticated no tiene INSERT directo sobre las tablas y anon no puede ejecutar la RPC. Todo se ejecutó con `ROLLBACK`; quedaron cero incidencias y cero auditorías nuevas, preservando dos planillas.

## Frontend
- `/demo/asistencias` permite crear, corregir y consultar incidencias del periodo.
- Se enlazó desde `/demo/planillas`.
- **No compilado en entorno local desde esta conexión**. Pendiente de `npm run lint`, `npm run build` y prueba visual/funcional.
- Mantener módulo como **informativo**: descansos médicos, vacaciones, feriados, descansos semanales y horas perdidas requieren reglas específicas, documentos de sustento y validación jurídico-laboral antes de traducirse en importes.

## Próximas tareas
- Calendario de turnos/jornadas por trabajador.
- Marcas diarias, horarios previstos y horas reales.
- Reglas versionadas de incidencias y remuneración sin suposiciones.
- Registro de revisiones y autorizaciones por un rol RRHH habilitado, y reporte por periodo.
