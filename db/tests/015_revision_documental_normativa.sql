-- QA reversible del flujo de evidencia laboral segregada.
BEGIN;
SELECT set_config('qa.owner',(SELECT id_usuario::text FROM public.entornos_demo LIMIT 1),true);
SELECT set_config('qa.demo',(SELECT id_demo::text FROM public.entornos_demo LIMIT 1),true);
SELECT set_config('qa.revisor',(SELECT id::text FROM auth.users
 WHERE lower(email)='josefh.patri@gmail.com'),true);
SELECT set_config('qa.regla',(SELECT id_regla::text FROM public.conceptos_laborales_reglas_demo
 WHERE codigo='SUELDO_BASE'),true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE v_exp uuid; v_count integer;
BEGIN
 PERFORM set_config('request.jwt.claim.sub',current_setting('qa.owner'),true);
 v_exp:=public.presentar_evidencia_normativa_demo(
  current_setting('qa.regla')::uuid,'ESSALUD',
  'https://orientacion.sunat.gob.pe/05-base-imponible-y-conceptos-afectos-aporte-essalud',
  'Prueba ficticia de trazabilidad que no concede habilitación de ninguna base legal.');
 PERFORM set_config('qa.expediente',v_exp::text,true);
 BEGIN
  PERFORM public.revisar_evidencia_normativa_demo(v_exp,'EVIDENCIA_REVISADA','');
  RAISE EXCEPTION 'QA_FAIL: autoaprobación';
 EXCEPTION WHEN OTHERS THEN
  IF SQLERRM LIKE 'QA_FAIL:%' THEN RAISE; END IF;
  IF SQLERRM NOT LIKE '%No autorizado%' THEN RAISE; END IF;
 END;
 PERFORM public.invitar_validador_normativo_demo('josefh.patri@gmail.com',true);
 PERFORM set_config('request.jwt.claim.sub',current_setting('qa.revisor'),true);
 SELECT count(*) INTO v_count FROM public.listar_evidencias_normativas_demo()
 WHERE id_expediente=v_exp;
 IF v_count<>0 THEN RAISE EXCEPTION 'QA_FAIL: acceso antes de aceptación'; END IF;
 IF (SELECT count(*) FROM public.demo_expedientes_normativos)<>0 THEN
  RAISE EXCEPTION 'QA_FAIL: fuga RLS'; END IF;
 PERFORM public.responder_validador_normativo_demo(current_setting('qa.demo')::uuid,true);
 SELECT count(*) INTO v_count FROM public.listar_evidencias_normativas_demo()
 WHERE id_expediente=v_exp AND puedo_revisar;
 IF v_count<>1 THEN RAISE EXCEPTION 'QA_FAIL: sin acceso tras consentimiento'; END IF;
 PERFORM public.revisar_evidencia_normativa_demo(v_exp,'EVIDENCIA_REVISADA',
 'Referencia examinada, pendiente de validación legal y contable independiente.');
 BEGIN
  PERFORM public.revisar_evidencia_normativa_demo(v_exp,'DESCARTADA',
   'No se permite una segunda revisión');
  RAISE EXCEPTION 'QA_FAIL: decisión duplicada';
 EXCEPTION WHEN OTHERS THEN
  IF SQLERRM LIKE 'QA_FAIL:%' THEN RAISE; END IF;
  IF SQLERRM NOT LIKE '%ya revisado%' THEN RAISE; END IF;
 END;
 PERFORM set_config('request.jwt.claim.sub',current_setting('qa.owner'),true);
 IF NOT EXISTS(
  SELECT 1 FROM public.reporte_control_normativo_demo()
  WHERE evidencias_revisadas=1 AND reglas_listas_para_calculo=0
  AND estado_emision='BLOQUEADO_POR_VALIDACION_LEGAL') THEN
  RAISE EXCEPTION 'QA_FAIL: revisión habilitó nómina'; END IF;
 PERFORM public.invitar_validador_normativo_demo('josefh.patri@gmail.com',false);
 PERFORM set_config('request.jwt.claim.sub',current_setting('qa.revisor'),true);
 SELECT count(*) INTO v_count FROM public.listar_evidencias_normativas_demo()
 WHERE id_expediente=v_exp;
 IF v_count<>0 THEN RAISE EXCEPTION 'QA_FAIL: revocación fallida'; END IF;
END $$;
RESET ROLE;
DO $$
BEGIN
 BEGIN
  UPDATE public.demo_normativa_auditoria SET detalle='manipulado'
  WHERE id_expediente=current_setting('qa.expediente')::uuid;
  RAISE EXCEPTION 'QA_FAIL: auditoría modificable';
 EXCEPTION WHEN OTHERS THEN
  IF SQLERRM LIKE 'QA_FAIL:%' THEN RAISE; END IF;
  IF SQLERRM NOT LIKE '%inmutable%' THEN RAISE; END IF;
 END;
END $$;
ROLLBACK;
SELECT (SELECT count(*) FROM public.demo_expedientes_normativos) expedientes,
(SELECT count(*) FROM public.demo_validadores_normativos) validadores,
(SELECT count(*) FROM public.demo_normativa_auditoria) eventos,
(SELECT count(*) FROM public.demo_planillas) planillas,
has_table_privilege('authenticated','public.demo_expedientes_normativos','INSERT') AS insercion_directa,
has_function_privilege('anon','public.revisar_evidencia_normativa_demo(uuid,text,text)','EXECUTE') AS anon_revisa;
