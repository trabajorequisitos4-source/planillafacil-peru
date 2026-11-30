# Flujo de revisión y cierre mensual — DEMO

Implementado para el control de asistencias, **independiente de las planillas salariales emitidas**.

## Estados
- `BORRADOR`: comienza el expediente del mes.
- `EN_REVISION`: se revisan los registros e incidencias.
- `CERRADO`: solo cuando el mes ha concluido, existe planificación registrada, no quedan jornadas sin registro ni incidencias pendientes de revisión.

Cada transición queda en `demo_periodos_asistencia_auditoria`. No se puede retroceder de estado ni cerrar dos veces. Las escrituras ordinarias de incidencias se bloquean en periodos cerrados; un cierre no genera descuentos.

## Control de seguridad
- RPC `cambiar_estado_asistencia_demo`: comprueba usuario autenticado, propietario, demo vigente, periodo primer día del mes y transición válida; serializa cambios de la demo.
- Las tablas tienen RLS propietario y solo SELECT para authenticated. Ningún cliente tiene INSERT/UPDATE/DELETE directo.
- `anon` no ejecuta la RPC.
- El cierre del mes pasado con 117 jornadas sin registro permanecería bloqueado hasta completar revisión y captura. **No se considera que falta registrar equivale a inasistencia.**

## Interfaz
- `/demo/periodos-asistencia` con estado, resumen y botón de transición.
- Desde `/demo/jornadas` se navega a la nueva pantalla.
- `/demo/revision-incidencias`: permite decidir, observar o rechazar cada incidencia; la decisión es definitiva en el piloto.

## Pruebas realizadas
- Crear BORRADOR y pasar a EN_REVISION; intentar cerrar noviembre antes de terminar y recibir rechazo.
- Acceso de otra cuenta denegado.
- El flujo de revisión genera auditoría; rechaza doble decisión y rechazo sin motivo.
- Después de rollback: cero periodos guardados y nueve incidencias aún pendientes.

## Pendiente para uso empresarial
- Exigir roles distintos para registro y aprobación (en demo ambas funciones pertenecen al dueño de prueba).
- Reapertura controlada con expediente auditado y autorización superior.
- Sustento documental y flujos de apelación.
- Jornada real, feriados, permisos y efectos salariales basados en normativa laboral peruana.
- Inmutabilidad de evidencias a nivel operativo y revisión de concurrencia, políticas y RPCs antes de producción.
