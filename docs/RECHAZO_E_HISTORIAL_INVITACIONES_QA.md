# PlanillaFácil Perú: rechazo e historial de invitaciones internas

## Cambios aplicados en Supabase
- `052_rechazar_invitacion_empresa_auditada.sql`: añade estado `RECHAZADA` y los campos privados `rechazado_por`, `rechazado_en`. El destinatario con correo confirmado puede rechazar una invitación empresarial pendiente mediante `rechazar_mi_invitacion_empresa(uuid)`, bajo comprobación de identidad y bloqueo de fila. Otra cuenta no puede rechazarla.
- La invitación rechazada no da acceso a la empresa, no puede aceptarse, no puede rechazarse dos veces y queda disponible el reenvío como nueva invitación.
- `053_historial_invitaciones_recibidas.sql`: `historial_mis_invitaciones_empresa()` permite consultar invitaciones finalizadas propias (aceptadas, rechazadas, revocadas o vencidas), máximo 15, sin devolver token ni token_hash.
- Las nuevas RPCs solo tienen EXECUTE para `authenticated`, no para `anon`; las tablas en `app_private` siguen con acceso directo denegado.

## Frontend
- `/mis-invitaciones`: botones Aceptar / Rechazar con confirmación; después del rechazo, estado explícito y desaparece de pendientes.
- Historial colapsado en `<details>` para reducir distracciones, separado de invitaciones activas.
- `/empresa/invitaciones`: el propietario ve los estados en castellano y puede decidir si vuelve a invitar tras un rechazo.
- No SMTP, correos automáticos ni notificaciones push.
- La página principal de producción no se despliega desde esta rama.

## QA reversible ejecutada
- `db/tests/044_rechazo_invitacion_por_destinatario.sql`: tercero sin permiso no puede rechazar; destinatario rechaza; la invitación deja de aparecer, no puede aceptarse de nuevo ni repetirse el rechazo; propietario ve el estado, sin crear membresía; se puede generar invitación nueva. Valida autor y fecha de rechazo en tabla privada.
- `db/tests/045_historial_invitaciones_aislado.sql`: propietario y tercera cuenta no pueden ver historial de otro correo; destinatario ve las invitaciones rechazada/revocada, pero ninguna figura como pendiente.
- Ambas pruebas usan BEGIN/ROLLBACK. Al final se mantienen dos membresías originales, cero invitaciones empresariales de prueba y ningún cambio en trabajadores ni planillas.

## Riesgos y siguiente intervención manual
- Falta probar los botones con la sesión real de un destinatario en Preview; las pruebas SQL simulan el JWT autenticado.
- La aceptación o rechazo en navegador **sí cambia** el estado real. Para probar, el dueño deberá emitir una invitación nueva a una cuenta ya verificada.
- El registro de usuarios nuevos permanece pausado hasta configurar una vía confiable de confirmación de correo.
- Los roles empresariales no conceden automáticamente permisos sobre incidencias de la demostración personal de otra cuenta.
- No se deben fusionar PRs anidados ni publicar en producción sin revisar dependencia y QA HTTP.
- Los avisos del asesor de seguridad de Supabase se revisan aparte; el número de funciones SECURITY DEFINER no implica por sí solo una vulnerabilidad concreta.
