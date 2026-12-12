# PlanillaFácil Perú — Gestión de miembros sin SMTP (noviembre 2026)

## Qué se puede utilizar sin correo transaccional
El dueño de una empresa puede crear un enlace de invitación de un solo uso y compartirlo manualmente por mensaje o en un borrador de Gmail. La persona invitada debe **tener una cuenta de Supabase Auth y un correo confirmado**. El token por sí solo no permite entrar.

Sin SMTP externo NO se puede completar correctamente el registro de correos nuevos que necesitan confirmación. Esto permanece pendiente por decisión del propietario; no hace falta cambiar contraseña de Gmail ni configuraciones de correo para usar miembros ya confirmados.

## Mejoras nuevas
- Migración 050: tabla privada de auditoría de retirada de membresías.
- RPC listar_miembros_empresa(uuid): enumera a los colaboradores únicamente para el dueño autenticado de esa empresa.
- RPC retirar_miembro_empresa(uuid,uuid): solo el dueño, nunca contra sí mismo ni contra DUENO o ADMIN, borra la membresía del colaborador y registra autor, empresa, persona y rol anterior.
- La retirada NO elimina auth.users ni los trabajadores históricos; RLS corta la visibilidad empresarial inmediatamente.
- Frontend de /empresa/invitaciones muestra miembros y ofrece confirmación en dos pasos antes de retirar.
- Server Actions verifican sesión y delegan autorización definitiva a PostgreSQL.
- Los enlaces de invitación generados en Preview enlazan a ese mismo deployment, no a la producción anterior; la ruta Preview sigue protegida en Vercel.

## QA ejecutada
Test db/tests/039_retirada_miembros_por_dueno.sql en BEGIN/ROLLBACK:
- Dueño de empresa B no puede listar ni retirar miembros de A.
- Revisor invitado no puede listar, revocar ni retirar al dueño.
- Dueño A ve dos miembros, retira al invitado y queda uno.
- Se crea exactamente un registro privado de auditoría.
- El usuario retirado deja de ver la empresa mediante RLS, aunque su cuenta permanezca válida.
- Tras ROLLBACK: cero invitaciones y auditorías persistentes; continúan las dos membresías originales. Usuarios anon no ejecutan la RPC.
La primera versión del test intentó leer auditoría privada desde rol restringido; se corrigió separando comprobaciones según permisos, luego pasó.

## Todavía pendiente
- Completar prueba HTTP real de ambas sesiones y aceptar una invitación desde el navegador.
- SMTP para confirmación de registros nuevos; no tocar Gmail personal por solicitud del dueño.
- No confundir membresía empresarial con permiso de revisión de incidencias de una demostración; aún son mecanismos distintos.
- Revisar todas las RPC privilegiadas, archivos privados y flujos empresariales antes de producción.
- Fusionar PR solo después de QA del flujo real.
