# QA sin SMTP — invitaciones y retiradas de colaboradores

## Estado y precondiciones

- SMTP personalizado permanece desactivado a petición del dueño. No se modifica la contraseña ni la configuración del correo.
- La interfaz pausa el registro de usuarios nuevos. Solo pueden aceptar una invitación cuentas preexistentes con el correo confirmado en Supabase Auth.
- La base de datos comprueba empresa, rol, correo confirmado, vencimiento y uso único del token.
- No se han enviado invitaciones reales ni se han creado miembros nuevos. QA SQL en BEGIN/ROLLBACK.
- El frontend está en una versión Preview de Vercel protegida, **NO** en producción.

## Procedimiento manual, cuando se desee probar el flujo E2E

1. Abre la URL Preview del último deployment READY en **Chrome** con la cuenta **propietaria** de una empresa de prueba. Comprueba que puedes entrar a `/empresa/invitaciones`.
2. Elige la empresa y el rol **REVISOR**. Escribe el correo de una segunda cuenta ya existente y confirmada (no sirve un alias no registrado). Pulsa «Generar invitación segura».
3. Pulsa «Copiar enlace». El enlace aparece una sola vez; no lo publiques ni lo envíes a terceros. No hace falta enviarlo por email; puedes abrirlo manualmente en otro navegador.
4. En **Edge** (sesión aislada), inicia sesión con la cuenta invitada y abre la **misma URL Preview**. Si la protección de Vercel pide autorización, accede con tu propia sesión de Vercel; no compartas contraseñas.
5. El enlace debe mostrar **solo** la empresa y el rol autorizados. Pulsa «Aceptar invitación y unirme». Debes ver la empresa en `/empresas`.
6. En Chrome, recarga `/empresa/invitaciones`. El estado debe mostrar invitación **ACEPTADA** y un colaborador adicional en la lista.
7. Prueba que Edge NO puede entrar a `/empresa/invitaciones` de esa empresa, ni consultar las incidencias personales de Chrome sin una delegación separada.
8. En Chrome, bajo «Colaboradores con acceso», pulsa «Retirar acceso» y luego confirma. En Edge recarga `/empresas`: debe desaparecer esa empresa; la cuenta personal continúa existiendo.
9. Si no vas a completar la prueba, **revoca la invitación pendiente**, en lugar de dejar un enlace activo.

## Resultado esperado y límites

- Solo el correo invitado puede aceptar; usar el mismo enlace por segunda vez falla.
- El enlace vence a los 7 días; el dueño puede revocar uno pendiente.
- El dueño nunca se puede retirar a sí mismo desde esa pantalla.
- Ser revisor de empresa NO autoriza revisar automáticamente incidencias de otro entorno demo. Se requiere delegación específica de revisión; no confundir ambas.
- Revocar la membresía elimina su acceso en nuevas consultas de la API, aunque un navegador podría conservar visualmente datos cargados antes de la retirada. No se eliminan archivos, trabajadores ni cuenta Auth.
- No se habilitan pagos laborales reales, boletas oficiales ni declaraciones.

## Pruebas automatizadas nuevas

- `db/tests/040_aislamiento_membresia_y_revision_demo.sql`: aceptación empresarial sin acceso a la demo ajena, rechazo de autoaprobaciones y pérdida de acceso tras retirar miembro.
- `db/tests/041_expiracion_reenvio_invitacion.sql`: invitación vencida rechazada, token de reemplazo permitido.
- `db/tests/042_privilegios_modulo_empresarial.sql`: ningún INSERT/UPDATE/DELETE directo de authenticated en tablas críticas, anon no puede ejecutar las RPC.
- Las 3 pruebas se ejecutaron sin error. 040/041 usan ROLLBACK y no modifican datos permanentes.

## Reactivación futura del registro

El flag de servidor `INVITED_SIGNUP_ENABLED=true` habilita la interfaz de alta de usuarios **solo cuando** se haya configurado y probado una vía de verificación por email. Sin ese flag, la interfaz muestra que el registro nuevo está pausado. No es un bloqueo de Supabase Auth a nivel proveedor; no debe considerarse control de seguridad del endpoint de registro.

Antes de añadir el flag hay que probar Auth Site URL, callback, mensajes de confirmación, protección de despliegues y error handling en Preview; no activarlo para producción sin pruebas.
