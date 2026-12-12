# Baseline de Supabase — PlanillaFácil Perú

**Inspección:** 12 de diciembre de 2026. Proyecto `rmopmultnqrdyksyzthw`, región sa-east-1, PostgreSQL 17.12. Estado `ACTIVE_HEALTHY` en la comprobación.

**Propósito:** conservar evidencia de qué existe en la base, sin migraciones destructivas ni datos personales. Este documento **no sustituye** una copia de seguridad restaurable ni demuestra que el esquema pueda reconstruirse desde cero.

## Estructura observada

Las siguientes tablas estaban presentes y tenían RLS habilitado: `public.empresas`, `public.empresa_usuarios`, `public.usuarios`, `public.trabajadores`, `public.historial_laboral`, `public.parametros_laborales`, `public.parametros_laborales_versiones`, `public.demo_trabajadores`, `public.demo_planillas`, `app_private.invitaciones_empresa` y `app_private.auditoria_membresias_empresa`.

No existen todavía en la base de producción `public.mype_periodos_piloto` ni `public.mype_entradas_piloto`. Sus propuestas de creación pertenecen al Sprint 3 experimental y **no se deben ejecutar automáticamente**.

Había 2 empresas, 2 membresías empresariales, 0 trabajadores empresariales, 27 trabajadores ficticios de demostración y 2 planillas ficticias.

## Funciones empresariales encontradas

Las RPC protegidas `registrar_empresa`, `modificar_empresa`, `eliminar_empresa`, `registrar_trabajador`, `modificar_condiciones_trabajador`, `dar_baja_trabajador`, `registrar_parametro_legal`, `modificar_parametro_legal`, `eliminar_parametro_legal`, `cambiar_rol_miembro_empresa`, `sesion_cumple_mfa` y `sincronizar_mfa` existen en `public`. Se publican como `SECURITY DEFINER`; esto **exige** revisar autorización y RLS en cada función. La existencia de la función no prueba que coincida línea por línea con el SQL versionado.

## Historial de migraciones

La tabla `supabase_migrations.schema_migrations` confirma registros de:
- `20261212163642` — `sprint2_corrige_registrar_empresa_generated_ruc_20261212` (reparación de columna RUC generada).
- `20261205174228` — `demo_registro_guard` (validación y unicidad de trabajadores demo).
- Migraciones de invitaciones/roles de noviembre, `historial_invitaciones_recibidas_20261130`, `rechazar_invitacion_empresa_auditada_20261130`, `invitaciones_internas_correo_verificado_20261130` y `gestionar_miembros_empresa_retirar_auditado_20261130`.
- `restricciones_integridad_snapshots_demo_20261130` y `bloquear_generador_heredado_inseguro_20261130`.

Los scripts `db/changes/054_sprint1_cambio_rol_y_doble_factor.sql`, `055_sprint2_gestion_empresas.sql`, `056_sprint2_gestion_trabajadores.sql` y `057_sprint2_parametros_legales.sql` **no constan individualmente** en ese historial, aunque sus tablas, funciones o políticas se encontraron en la base. Posibles ejecuciones manuales anteriores no deben registrarse como migraciones idénticas sin comparación de definiciones. El SQL 058 sí tiene corrección aplicada y comprobada.

## Resultado de QA

- `db/baseline/inspeccionar_esquema_20261212.sql` se ejecutó sin errores como consulta de solo lectura.
- El sistema conserva políticas SELECT para la empresa y sus trabajadores, junto con políticas restrictivas MFA en las tablas fundamentales.
- El Sprint 1 `db/tests/047` y Sprint 2 `db/tests/048` se ejecutaron en transacciones reversibles y pasaron después de reparar registrar_empresa.
- La revisión de metadata **no** cubre todo el catálogo de funciones ni la configuración de Auth/Storage, y falta una prueba HTTP real del flujo completo.

## Próximos pasos para dar por cerrado el baseline

1. Crear un respaldo y **restaurarlo** en un proyecto Supabase separado, verificando acceso, RLS, roles, funciones y filas.
2. Comparar `pg_get_functiondef`, columnas, constraints, políticas, permisos y triggers para los SQL 054–057 con la base original.
3. Identificar los cambios que se aplicaron manualmente y documentar su orden, sin manipular retrospectivamente `supabase_migrations.schema_migrations` sin equivalencia comprobada.
4. Ejecutar el conjunto de pruebas en la réplica, registrar los resultados y ensayar un rollback.
5. Recién después considerar el baseline listo para nuevas migraciones del motor MYPE.

La consulta del inventario no utiliza nombres de trabajadores, correos, DNI, claves ni tokens.
