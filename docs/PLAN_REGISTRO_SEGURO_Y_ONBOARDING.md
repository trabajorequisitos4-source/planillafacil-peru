# Preparación del registro de usuarios y empresas — PlanillaFácil Perú

Estado: DISEÑO Y PLAN DE VALIDACIÓN. **No habilitar el registro público todavía**.

## Objetivo
Ofrecer registro seguro de personas con correo verificado, creación o solicitud de empresa y acceso autorizado por rol. La demostración educativa debe seguir separada de planillas laborales reales.

## Precondiciones (obligatorias)
1. Terminar auditoría y pruebas cruzadas de RLS (lectura, INSERT, UPDATE, DELETE y RPC) entre 2 empresas con usuarios diferentes. No basta con una prueba de SELECT.
2. Revisar las 28 RPC SECURITY DEFINER y revocar permisos sobrantes; especialmente las de creación de empresas, invitaciones y aprobación.
3. Configurar y probar en Supabase Auth Site URL y Redirect URLs para producción y previews permitidos. **No aceptar un parámetro redirect arbitrario**.
4. Confirmar flujo de verificación de correo y restablecimiento de contraseña, expiración de enlaces, reintentos, límites de envío y de intentos. Mantener las restricciones de Supabase Free sin cambiarlas.
5. Definir protección contra abuso compatible con Free: CAPTCHA/rate limits disponibles, políticas de contraseña, limitación de operaciones sensibles. Si algo no está disponible, documentarlo, no fingir que existe.
6. No exponer service_role/secret en NEXT_PUBLIC, navegador, Git ni logs. El registro en el frontend utilizará solo la publishable key.
7. Separar autorización de identidad: un usuario registrado no pertenece a ninguna empresa hasta una asignación verificada en servidor.
8. Evitar autoaprobar empresas, autoasignar roles DUENO/ADMIN, o aceptar id_empresa/id_rol suministrados por el cliente como autoridad.
9. En la creación de empresas: RUC validado, unicidad, estado PENDIENTE; completar validación legítima antes de permitir operar con datos reales. Un RUC con 11 dígitos no acredita la existencia/representación.
10. Implementar onboarding para estados: correo no verificado, sin empresa, empresa pendiente, invitación recibida, demo activa/vencida, cuenta bloqueada.
11. Garantizar transacción e idempotencia del alta/asignación: no duplicar empresas, membresías, demostraciones ni invitaciones tras refrescar o repetir solicitudes.
12. Probar aplicaciones móviles, mensajes genéricos (sin enumeración de cuentas) y escenarios de error de red.
13. Registrar auditoría de altas, invitaciones, aprobaciones y cambios de rol sin contraseñas, tokens, DNI ni secretos.
14. Mantener un usuario de prueba sin privilegios y otro perteneciente a una empresa distinta, para E2E. No reutilizar credenciales ni enviar contraseñas a ChatGPT.

## Flujo previsto
Portada pública (/)
  -> Registro (/registro, futuro, NO HABILITADO)
  -> Supabase Auth signup con correo verificado
  -> Pantalla de confirmación de correo
  -> Onboarding sin permisos de empresa
  -> Crear solicitud de empresa o aceptar invitación autenticada
  -> Validación de empresa y rol EN SERVIDOR
  -> Dashboard limitado según permisos y estado

Ingreso existente (/login) -> /dashboard (autenticación + RLS y autorización en RPC).

## Separaciones importantes
- Empresa (empresas + empresa_usuarios): acceso a datos empresariales condicionado a rol y verificación.
- Demostración (entornos_demo + demo_*): pertenece al usuario dueño, no a su empresa. No presentarla como planilla real.
- Empleados de demostración no son trabajadores reales ni deben migrarse automáticamente a una empresa.

## Pruebas de aceptación antes de abrir el registro
- Registro válido, correo duplicado, correo inválido y verificación tardía.
- Invitación manipulada/caducada/duplicada, empresa de otro usuario, rol elevado falsificado.
- Cambio de id_empresa o id_usuario en peticiones: rechazo o cero filas.
- RLS de tablas y RPC; uso de enlaces privados de otra empresa.
- Recuperación de contraseña y cierre de sesión en todas las rutas.
- Enlace de redirección fuera de los dominios permitidos: rechazo.
- Signup en pantallas estrechas, navegación por teclado, estados de carga y errores.
- Ninguna ruta de registro público disponible antes de aprobar la auditoría.

## Cuándo activarlo
Después de cerrar los controles críticos de seguridad y de probar el onboarding completo con dos empresas ficticias; idealmente **antes de presentar el sistema a evaluadores externos**, pero no antes de contar con pruebas automáticas de registro y autorización.

## Dashboard enriquecido
Los contadores de personal, incidencias y planillas se obtienen exclusivamente por id_demo del usuario autenticado y están sujetos a RLS. No hay cifras globales. Un entorno nuevo debe mostrar ceros y el siguiente paso; un entorno vencido seguirá sin permitir operaciones que requieran vigencia.

## Despliegue
Probar los cambios en Vercel Preview protegida. No fusionar ni publicar registro abierto automáticamente. Actualizar este documento si cambia la arquitectura de roles o la legislación.
