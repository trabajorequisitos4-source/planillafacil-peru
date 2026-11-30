# PlanillaFácil Perú — notificaciones de invitaciones dentro de la aplicación

## Propósito
No depender de Gmail ni SMTP para notificar a **usuarios existentes** sobre:
- Invitaciones empresariales para integrarse con rol REVISOR, CONTADOR o RRHH.
- Invitaciones de demostración para revisar incidencias.

## Backend
- Migración 051: `listar_mis_invitaciones_empresa()` devuelve únicamente las invitaciones PENDIENTE vigentes con **correo confirmado de Auth coincidente**. No devuelve el hash del token ni requiere conocer el enlace.
- `aceptar_mi_invitacion_empresa(uuid)` vuelve a comprobar correo confirmado, destinatario, vigencia y estado; utiliza la función original de aceptación para completar la membresía y marcar la invitación como usada.
- Acceso EXECUTE solo para authenticated; las tablas en app_private siguen inaccesibles de forma directa.

## Frontend
- `/mis-invitaciones`: bandeja de dos tipos de invitaciones, aprobación/rechazo de revisión y aceptación empresarial.
- `/dashboard`: aviso de ambas categorías en el centro de tareas, botón con campana y contador.
- Navegación a invitaciones accesible desde panel y otras páginas de la aplicación.
- La interfaz no promete envío por correo ni push: el contador se actualiza al abrir o actualizar la página.
- El registro de cuentas nuevas sigue pausado mientras SMTP no funcione; no se modifica la configuración de Auth.

## Pruebas SQL
- `db/tests/043_invitaciones_internas_por_sesion.sql` ejecutado en BEGIN/ROLLBACK:
  - dueño y tercera cuenta no ven invitaciones dirigidas a otra persona;
  - la cuenta equivocada no puede aceptarla;
  - la cuenta correcta la ve y acepta;
  - tras aceptar desaparece de la bandeja;
  - no puede aceptarse dos veces;
  - la aceptación empresarial no permite operaciones oficiales de nómina;
  - anon no puede consultar ni aceptar mediante las RPC.
- Resultado final: cero invitaciones empresariales de prueba persistidas y dos membresías empresariales originales intactas.

## Estado observado
- En la cuenta QA del revisor: una invitación de revisión de incidencias pendiente y cero invitaciones empresariales pendientes.
- La invitación de revisión ya existía; se muestra ahora en el centro unificado.
- No enviar invitaciones de prueba a terceros sin instrucción expresa del propietario.

## QA manual pendiente
1. Abrir última Preview READY en un navegador con la cuenta revisora.
2. Ir a /dashboard: debe aparecer contador 1 e información sobre revisión.
3. Abrir /mis-invitaciones: debe aparecer la invitación de revisión.
4. Si se desea, aceptarla y confirmar acceso a incidencias. Eso sí altera el estado real de la invitación.
5. Para probar invitación empresarial, desde la cuenta propietaria crear una dirigida a un correo ya verificado, abrir la bandeja con esa cuenta y aceptar.
6. Recargar el panel en ambos navegadores; el contador debe reflejar el estado.
7. Comprobar que las demás cuentas no pueden consultar ni aceptar invitaciones ajenas.

La Preview puede estar protegida por Vercel Authentication. No fusionar a production/main sin pruebas de navegación con sesiones reales.
