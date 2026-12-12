-- QA reversible: auditoría de enlace y bloqueo documental del periodo cerrado.
-- El sustento creado aquí es un metadato ficticio TEMPORAL y se revierte.
BEGIN;
DO $$
DECLARE
  v_owner uuid;
  v_demo uuid;
  v_otro uuid;
  v_inc uuid;
  v_doc uuid;
  v_registro bigint;
BEGIN
  SELECT d.id_usuario,d.id_demo INTO STRICT v_owner,v_demo
  FROM public.entornos_demo d LIMIT 1;
  SELECT u.id INTO STRICT v_otro FROM auth.users u
  WHERE lower(u.email)='josefh.patri@gmail.com';
  SELECT i.id_incidencia INTO STRICT v_inc
  FROM public.demo_incidencias_asistencia i
  JOIN public.demo_incidencias_revisiones r USING(id_incidencia)
  WHERE i.id_demo=v_demo AND r.estado='PENDIENTE'
    AND i.fecha >= DATE '2026-11-01' AND i.fecha < DATE '2026-12-01'
  LIMIT 1;

  INSERT INTO public.demo_sustentos_incidencias(
    id_incidencia,id_demo,ruta_storage,nombre_archivo,
    tipo_mime,tamano_bytes,descripcion,subido_por
  ) VALUES(
    v_inc,v_demo,
    v_demo::text||'/'||v_inc::text||'/qa-solo-metadato.pdf',
    'qa-solo-metadato.pdf','application/pdf',128,'Prueba reversible',v_owner
  ) RETURNING id_sustento INTO v_doc;

  PERFORM set_config('request.jwt.claim.sub',v_owner::text,true);
  v_registro:=public.auditar_enlace_sustento_demo(v_doc);
  IF v_registro IS NULL THEN RAISE EXCEPTION 'QA_FAIL: sin auditoría'; END IF;

  PERFORM set_config('request.jwt.claim.sub',v_otro::text,true);
  BEGIN
    PERFORM public.auditar_enlace_sustento_demo(v_doc);
    RAISE EXCEPTION 'QA_FAIL: auditoría de documento ajeno permitida';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'QA_FAIL:%' THEN RAISE; END IF;
    IF SQLERRM NOT LIKE '%no autorizado%' THEN RAISE; END IF;
  END;

  PERFORM set_config('request.jwt.claim.sub',v_owner::text,true);
  INSERT INTO public.demo_periodos_asistencia(id_demo,periodo,estado,modificado_por)
  VALUES(v_demo,DATE '2026-11-01','CERRADO',v_owner);

  BEGIN
    PERFORM public.registrar_sustento_incidencia_demo(
      v_inc,v_demo::text||'/'||v_inc::text||'/archivo-inexistente.pdf',
      'archivo-inexistente.pdf','application/pdf',128,'QA');
    RAISE EXCEPTION 'QA_FAIL: cargó después del cierre';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'QA_FAIL:%' THEN RAISE; END IF;
    IF SQLERRM NOT LIKE '%Periodo de asistencia cerrado%' THEN RAISE; END IF;
  END;
END $$;
ROLLBACK;
SELECT 'OK: cierre y auditoría; cero cambios persistentes' AS prueba;
