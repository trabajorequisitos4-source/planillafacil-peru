-- Suite de regresión del control mensual. Todo es reversible.
BEGIN;
SELECT set_config('qa.owner',
 (SELECT id_usuario::text FROM public.entornos_demo LIMIT 1),true);
SELECT set_config('qa.reviewer',
 (SELECT id::text FROM auth.users WHERE lower(email)='josefh.patri@gmail.com'),true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE
 v_num integer;v_bloqueos integer;v_noviembre integer;v_diciembre integer;
 v_futuro text;v_id uuid;v_row record;
BEGIN
 PERFORM set_config('request.jwt.claim.sub',current_setting('qa.owner'),true);
 SELECT count(*),count(*) FILTER(WHERE bloquea_emision)
 INTO v_num,v_bloqueos
 FROM public.control_calidad_planilla_demo(DATE '2026-11-01');
 IF v_num<>10 OR v_bloqueos<1 THEN
  RAISE EXCEPTION 'QA_FAIL: control sin 10 entradas o sin bloqueos';
 END IF;
 SELECT valor INTO STRICT v_noviembre
 FROM public.control_calidad_planilla_demo(DATE '2026-11-01')
 WHERE codigo='DIAS_SIN_REGISTRO';
 SELECT valor,detalle INTO STRICT v_diciembre,v_futuro
 FROM public.control_calidad_planilla_demo(DATE '2026-12-01')
 WHERE codigo='DIAS_SIN_REGISTRO';
 IF v_noviembre<0 OR v_diciembre<>0 OR v_futuro NOT LIKE '%futuros%' THEN
  RAISE EXCEPTION 'QA_FAIL: programaciones futuras fueron contadas como vencidas';
 END IF;
 IF NOT EXISTS(SELECT 1 FROM public.control_calidad_planilla_demo('2026-12-01')
  WHERE codigo='PENSIONES' AND estado='BLOQUEADO') THEN
  RAISE EXCEPTION 'QA_FAIL: falta bloqueo de pensiones diciembre';
 END IF;
 IF NOT EXISTS(SELECT 1 FROM public.control_calidad_planilla_demo('2026-11-01')
  WHERE codigo='EMISION_INTEGRAL' AND bloquea_emision) THEN
  RAISE EXCEPTION 'QA_FAIL: posible emisión indebida';
 END IF;
 v_id:=public.guardar_control_calidad_demo('2026-11-01',
  'Prueba automatizada reversible de calidad');
 SELECT * INTO STRICT v_row FROM public.demo_control_calidad_capturas
 WHERE id_captura=v_id;
 IF jsonb_array_length(v_row.resultados)<>10
  OR v_row.cantidad_bloqueos<>v_bloqueos
  OR length(v_row.hash_sha256)<>64 THEN
  RAISE EXCEPTION 'QA_FAIL: captura no coincide con diagnóstico';
 END IF;
 PERFORM set_config('request.jwt.claim.sub',current_setting('qa.reviewer'),true);
 IF (SELECT count(*) FROM public.demo_control_calidad_capturas)<>0 THEN
  RAISE EXCEPTION 'QA_FAIL: fuga RLS de capturas ajenas';
 END IF;
 BEGIN
  PERFORM public.guardar_control_calidad_demo('2026-11-01','Cuenta ajena');
  RAISE EXCEPTION 'QA_FAIL: cuenta ajena guardó captura';
 EXCEPTION WHEN OTHERS THEN
  IF SQLERRM LIKE 'QA_FAIL:%' THEN RAISE; END IF;
  IF SQLERRM NOT LIKE '%Demo no disponible%' THEN RAISE; END IF;
 END;
END $$;
RESET ROLE;

DO $$
BEGIN
 BEGIN
  UPDATE public.demo_control_calidad_capturas
  SET etiqueta='ALTERADO' WHERE etiqueta='Prueba automatizada reversible de calidad';
  RAISE EXCEPTION 'QA_FAIL: captura mutable';
 EXCEPTION WHEN OTHERS THEN
  IF SQLERRM LIKE 'QA_FAIL:%' THEN RAISE; END IF;
  IF SQLERRM NOT LIKE '%inmutable%' THEN RAISE; END IF;
 END;
END $$;
ROLLBACK;

SELECT
 (SELECT count(*) FROM public.demo_control_calidad_capturas) capturas_persistidas,
 (SELECT count(*) FROM public.demo_planillas) planillas_preservadas,
 (SELECT count(*) FROM public.demo_trabajadores) trabajadores_preservados,
 has_function_privilege('anon','public.control_calidad_planilla_demo(date)','EXECUTE') anon_consulta,
 has_function_privilege('anon','public.guardar_control_calidad_demo(date,text)','EXECUTE') anon_guarda,
 has_table_privilege('authenticated','public.demo_control_calidad_capturas','UPDATE') cliente_edita;
