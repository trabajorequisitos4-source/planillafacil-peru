-- Diagnóstico de SOLO LECTURA del esquema activo de PlanillaFácil.
-- No ejecuta migraciones, no altera datos ni enumera emails/nombres/DNI.
-- Ejecutar en Supabase SQL Editor o una réplica autorizada.
SELECT c.table_schema, c.table_name,
       coalesce(pg.relrowsecurity,false) AS rls_habilitada
FROM information_schema.tables c
JOIN pg_namespace n ON n.nspname=c.table_schema
JOIN pg_class pg ON pg.relnamespace=n.oid AND pg.relname=c.table_name
WHERE c.table_schema IN ('public','app_private')
  AND c.table_type='BASE TABLE'
  AND c.table_name IN ('empresas','empresa_usuarios','usuarios','trabajadores',
    'historial_laboral','parametros_laborales','parametros_laborales_versiones',
    'demo_trabajadores','demo_planillas','invitaciones_empresa',
    'auditoria_membresias_empresa','mype_periodos_piloto','mype_entradas_piloto')
ORDER BY c.table_schema,c.table_name;

SELECT p.proname AS funcion,pg_get_function_identity_arguments(p.oid) AS argumentos,
       p.prosecdef AS privilegios_definidor
FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
WHERE n.nspname='public' AND p.proname IN
 ('cambiar_rol_miembro_empresa','sesion_cumple_mfa','sincronizar_mfa',
  'registrar_empresa','modificar_empresa','eliminar_empresa',
  'registrar_trabajador','modificar_condiciones_trabajador','dar_baja_trabajador',
  'registrar_parametro_legal','modificar_parametro_legal','eliminar_parametro_legal',
  'mype_registrar_entrada')
ORDER BY p.proname;

SELECT version,name FROM supabase_migrations.schema_migrations
WHERE name ILIKE '%sprint%' OR name ILIKE '%demo_registro_guard%'
  OR name ILIKE '%invitaciones%' OR name ILIKE '%integridad_snapshots%'
  OR name ILIKE '%generador_heredado%'
ORDER BY version;

SELECT tablename,policyname,cmd,roles::text FROM pg_policies
WHERE schemaname='public' AND tablename IN
 ('empresas','empresa_usuarios','trabajadores','historial_laboral')
ORDER BY tablename,policyname;
