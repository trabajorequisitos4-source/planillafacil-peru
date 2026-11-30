# Revisión y autorización de incidencias — estado 2026-11-29

## Objetivo
Revisar incidencias de demostración con estado **PENDIENTE, APROBADA, OBSERVADA o RECHAZADA**, sin liquidar remuneraciones automáticamente. La aprobación equivale a validación interna del registro, **no** prueba que una ausencia sea injustificada ni implica un descuento legalmente permitido.

## Implementación Supabase
- `demo_incidencias_revisiones`: un expediente por incidencia, con autor y fecha de decisión.
- `demo_incidencias_revisiones_auditoria`: registra cada decisión.
- Una incidencia nueva genera expediente PENDIENTE con trigger.
- Las 9 incidencias ficticias anteriores recibieron expedientes PENDIENTE, sin decisión artificial.
- Función `revisar_incidencia_demo`: solo usuario autenticado dueño de demo activa, bloquea otra identidad, exige motivo para observar/rechazar; decisión única.
- Incidencia con decisión ya tomada no puede editarse o borrarse con operaciones normales.
- RLS permite únicamente lectura de expedientes y auditoría por propietario; no hay INSERT/UPDATE directo para authenticated; anon no puede ejecutar RPC de revisión.

## Interfaz
- Nueva ruta `/demo/revision-incidencias`: lista por mes, estado, comentario y formulario de decisión.
- Accesos desde `/demo/asistencias` y `/demo/jornadas`.

## Pruebas
- Se aprobó temporalmente una observación y se confirmó evento de auditoría.
- Se rechazaron cambio de decisión, rechazo sin motivo y una edición directa no autorizada.
- Una cuenta autenticada de otro entorno no pudo revisar.
- Rollback: 9 expedientes pendientes, 0 decisiones persistidas.
- La nueva pantalla necesita confirmación de compilación CI y prueba de navegador.

## Pendiente antes de producción
- Separación de facultades entre quien registra y quien revisa: en demo se permite al mismo dueño; no es segregación suficiente para un empleador real.
- Adjuntar documentos de sustento, reclamaciones y reapertura con nueva decisión auditada bajo autorización específica.
- Flujo de control por periodo (borrador, en revisión, cerrado), con reglas de cierre, congelación de calendario y control de cambios.
- Reglas laborales peruanas para ausencias, permisos y descuentos; no conectar directamente este registro con remuneraciones.
