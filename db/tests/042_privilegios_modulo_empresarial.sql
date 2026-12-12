-- QA de privilegios: no exponer escrituras directas para saltar las RPC de autorización.
DO $qa$
DECLARE
  tabla text;
  firm text;
BEGIN
  FOREACH tabla IN ARRAY ARRAY[
    'public.empresa_usuarios',
    'public.empresas',
    'public.roles',
    'public.usuarios',
    'app_private.invitaciones_empresa',
    'app_private.auditoria_membresias_empresa'
  ] LOOP
    IF has_table_privilege('authenticated',tabla,'INSERT')
       OR has_table_privilege('authenticated',tabla,'UPDATE')
       OR has_table_privilege('authenticated',tabla,'DELETE') THEN
      RAISE EXCEPTION 'QA_FAIL: authenticated puede modificar directamente %',tabla;
    END IF;
    IF has_table_privilege('anon',tabla,'SELECT') THEN
      RAISE EXCEPTION 'QA_FAIL: anon puede leer %',tabla;
    END IF;
  END LOOP;
  FOREACH firm IN ARRAY ARRAY[
    'public.crear_invitacion_empresa(uuid,text,text,text)',
    'public.aceptar_invitacion_empresa(text)',
    'public.consultar_invitacion_empresa(text)',
    'public.revocar_invitacion_empresa(uuid)',
    'public.listar_invitaciones_empresa(uuid)',
    'public.listar_miembros_empresa(uuid)',
    'public.retirar_miembro_empresa(uuid,uuid)'
  ] LOOP
    IF has_function_privilege('anon',firm,'EXECUTE') THEN
      RAISE EXCEPTION 'QA_FAIL: función % expuesta a anon',firm;
    END IF;
  END LOOP;
  RAISE NOTICE 'QA_PASS: sin escrituras directas ni RPC anónimas del módulo empresarial';
END $qa$;
