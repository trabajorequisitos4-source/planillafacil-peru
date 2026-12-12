# Separación de responsabilidades en revisión de incidencias

## Flujo experimental
1. El propietario de `prueba@senati.pe` registra o corrige una incidencia. No puede aprobar sus propios registros.
2. El propietario accede a `/demo/revision-incidencias`, escribe el correo de otra cuenta previamente registrada y confirmada y pulsa **Autorizar revisor**.
3. Se genera una invitación sin acceso al contenido laboral.
4. La cuenta invitada inicia sesión y **acepta expresamente** la invitación. Solo entonces puede consultar la cola y decidir.
5. El propietario puede revocar la delegación desde el mismo panel. Una revocación corta inmediatamente futuras consultas RPC y revisiones.
6. Una decisión queda firmada por `revisado_por`, fecha y auditoría; no puede reescribirse.

## Seguridad
- Los revisores no reciben rol de dueño, acceso a planillas ni permisos administrativos globales.
- El propietario no puede aprobar aunque sea superadministrador global.
- No se asignó ninguna delegación real en los cambios de esta migración.
- Datos protegidos por funciones con validación de `auth.uid()`, demo y autorización aceptada.
- La tabla `demo_revisores_autorizados` permite lectura de la propia invitación, pero no escritura directa.
- Una cuenta invitada sin aceptar no puede listar ni revisar.
- Una cuenta revocada tampoco.
- Se necesita diseñar una interfaz para elegir entre varios entornos si un revisor trabaja con más de una empresa: esta fase toma el primero disponible en lugar de ofrecer selección.
- La invitación no envía correos automáticamente; es una bandeja dentro del sistema.

## Pruebas SQL
El archivo `db/tests/008_revisor_separado_consentimiento.sql` cubre autoaprobación prohibida, invitación no aceptada, aceptación, decisión, decisión duplicada y revocación, siempre en transacción con `ROLLBACK`.

## Pendientes
- No hay segregación formal de roles empresariales ni verificación documental de incidencias.
- Historial de ausencias y permisos sigue siendo informativo; no autoriza deducción salarial ni pago por sí solo.
- Antes de comercializar, evaluar protección contra fraude, trazabilidad de aceptaciones, permisos de revisión por empresa, fechas de vigencia y obligaciones de privacidad.
