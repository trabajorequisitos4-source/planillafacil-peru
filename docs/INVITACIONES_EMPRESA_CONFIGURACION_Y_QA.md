# PlanillaFácil Perú — Invitaciones empresariales: entrega y configuración

## Funcionalidad implementada
- Los dueños de empresas pueden generar invitaciones para un correo, empresa y rol REVISOR/CONTADOR/RRHH.
- Enlace con token aleatorio de 256 bits. Solo SHA-256 queda almacenado en tabla privada.
- Vencimiento a los 7 días, revocación, límite de 10 invitaciones por empresa/24 h.
- Correo confirmado comparado por backend contra auth.users (no user_metadata).
- Aceptación explícita: alta en public.usuarios si falta + empresa_usuarios con la empresa y rol invitados.
- Verificación RLS y autorización: usuario invitado no ve empresas ajenas ni puede autoasignarse DUENO.
- Página /empresa/invitaciones con formulario, copia de enlace y borrador de Gmail. **No envía automáticamente invitaciones**.
- Páginas /invitacion/aceptar, /registro (registro solo con enlace), /auth/callback, /empresas.
- La página /login conserva la ruta de invitación después de iniciar sesión.

## Pruebas ejecutadas
- db/tests/036_invitaciones_empresa_seguridad.sql: dueño equivocado, duplicidad, escalada de rol, correo ajeno, aceptación, uso único, revocación, bloqueo por empresa no verificada. ROLLBACK sin datos permanentes.
- db/tests/037_invitacion_previsualizacion_correo.sql: solo el correo verificado puede visualizar rol y empresa; después de aceptar la invitación ya no se puede previsualizar. ROLLBACK.
- db/tests/038_rls_membresia_empresarial_por_invitacion.sql: tras aceptar, el usuario ve solo la nueva empresa; no ve otras membresías, no puede invitar y no opera planilla real. ROLLBACK.
- Next.js 16 build Ready en Vercel Preview, sin requerir claves en el navegador.

## PASOS MANUALES NECESARIOS PARA INVITADOS NUEVOS

### 1. Supabase Auth: URL de confirmación
1. Abrir https://supabase.com/dashboard/project/rmopmultnqrdyksyzthw/auth/url-configuration
2. Poner Site URL: https://planillafacil-peru.vercel.app
3. Agregar a Redirect URLs el patrón https://planillafacil-peru.vercel.app/auth/callback*
4. Guardar. Mantener activada la confirmación de correo en Authentication > Providers > Email.

### 2. Correo de confirmación (necesario para correos fuera del equipo de Supabase)
Supabase predeterminado solo permite enviar mensajes a direcciones preautorizadas dentro del equipo del proyecto.
Configurar SMTP propio en Supabase -> Authentication -> SMTP Settings.
Usar la cuenta y proveedor de correo elegido, remitente verificado, servidor, puerto y credenciales directamente en Supabase Dashboard.
No introducir credenciales en GitHub, en el navegador del cliente ni por chat.
Usar un proveedor transaccional con buena reputación; con Gmail como SMTP verificar límites y políticas de Google.

### 3. Acceso de invitados a Vercel
La protección Vercel Authentication está habilitada para todos los despliegues. Usuarios externos NO podrán abrir la invitación hasta autorizar el acceso en la plataforma o quitar la protección para **Production**.
Revisar Vercel -> Project Settings -> Deployment Protection.
Si se habilita acceso público a Production, mantener Preview protegidos y no hacerlo antes de verificar E2E y los módulos de datos. Decisión del dueño del proyecto.

### 4. Prueba del flujo de extremo a extremo
1. Iniciar sesión en una cuenta que figure como DUENO de una empresa (no confundir con ser dueño solo de una demo).
2. Entrar a /empresa/invitaciones, elegir empresa, correo y rol REVISOR, generar enlace.
3. Abrir el borrador de Gmail y enviar el enlace manualmente, o copiarlo.
4. El invitado debe usar el mismo correo, registrarse si no tiene cuenta, verificar su email y seguir el enlace.
5. Antes de aceptar debe ver empresa y rol. Al aceptar debe aparecer en /empresas.
6. Con otra cuenta y el mismo enlace debe aparecer un rechazo.
7. Comprobar que el usuario REVISOR no opera nóminas, invita terceros ni accede a empresas ajenas.
8. Revocar una invitación de prueba y verificar que no se puede aceptar.

## LÍMITES CONOCIDOS
- Las invitaciones empresariales NO sustituyen la delegación de incidencias de demo. Son modelos distintos; integrar revisión empresarial requiere un motor de incidencias de empresa con permisos revisados.
- No hay envío automático del correo empresarial desde PlanillaFácil. Hoy la acción **Preparar correo en Gmail** solo abre un borrador y exige pulsar Enviar manualmente.
- En el plan Supabase Free, Custom SMTP puede requerir un proveedor externo y sus propias cuotas. No cambiar de plan de Supabase ni introducir datos de pago sin autorización.
- No se fusionó a main y la producción sigue en la versión estable del frontend hasta superar configuración y pruebas reales.
- Alta empresarial no es alta legal verificada: ninguna empresa PENDIENTE puede operar planillas oficiales.
