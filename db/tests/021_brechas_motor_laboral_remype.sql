-- Suite de regresión: brechas de 10 temas por trabajador y aprobación REMYPE bloqueada.
BEGIN;
SELECT set_config('qa.owner',(SELECT id_usuario::text FROM public.entornos_demo LIMIT 1),true);
SELECT set_config('qa.worker',(SELECT id_trabajador::text FROM public.demo_trabajadores LIMIT 1),true);
SELECT set_config('qa.other',(SELECT id::text FROM auth.users
 WHERE id<>(SELECT id_usuario FROM public.entornos_demo LIMIT 1) LIMIT 1),true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE v_trabajador uuid:=current_setting('qa.worker')::uuid;
 v_total integer;v_emisibles integer;v_personas integer;
BEGIN
 PERFORM set_config('request.jwt.claim.sub',current_setting('qa.owner'),true);
 SELECT count(DISTINCT id_trabajador),count(*),count(*) FILTER(WHERE listo_para_pago)
 INTO v_personas,v_total,v_emisibles
 FROM public.brechas_motor_laboral_demo(DATE '2026-11-01',NULL);
 IF v_personas<>6 OR v_total<>60 OR v_emisibles<>0 THEN
  RAISE EXCEPTION 'QA_FAIL: seis personas, 60 validaciones y cero emisibles esperadas: % % %',
    v_personas,v_total,v_emisibles;
 END IF;
 SELECT count(*) INTO v_total
 FROM public.brechas_motor_laboral_demo(DATE '2026-11-01',v_trabajador);
 IF v_total<>10 THEN RAISE EXCEPTION 'QA_FAIL: filtro personal inválido'; END IF;
 SELECT count(*) INTO v_total
 FROM public.brechas_motor_laboral_demo(DATE '2027-01-01',v_trabajador)
 WHERE tema='ESSALUD' AND estado='FALTAN_TASAS';
 IF v_total<>1 THEN RAISE EXCEPTION 'QA_FAIL: heredó tasas a 2027'; END IF;
 BEGIN
  PERFORM public.configurar_perfil_laboral_demo(
   v_trabajador,'MICRO_REMYPE',8,false,true,'Prueba que nunca debe aprobar REMYPE');
  RAISE EXCEPTION 'QA_FAIL: permitir validación REMYPE desde el cliente';
 EXCEPTION WHEN OTHERS THEN
  IF SQLERRM LIKE 'QA_FAIL:%' THEN RAISE; END IF;
  IF SQLERRM NOT LIKE '%requiere comprobación externa%' THEN RAISE; END IF;
 END;
 PERFORM public.configurar_perfil_laboral_demo(
  v_trabajador,'GENERAL_728',8,false,false,'Perfil no verificado, QA reversible');
 IF NOT EXISTS(SELECT 1 FROM public.demo_perfiles_regimen_laboral
  WHERE id_trabajador=v_trabajador AND NOT regimen_verificado
   AND NOT remype_verificado) THEN
  RAISE EXCEPTION 'QA_FAIL: un perfil fue marcado verificado sin aprobación';
 END IF;
 IF current_setting('qa.other',true) IS NOT NULL
    AND current_setting('qa.other')<>'' THEN
  PERFORM set_config('request.jwt.claim.sub',current_setting('qa.other'),true);
  BEGIN
   PERFORM 1 FROM public.brechas_motor_laboral_demo('2026-11-01',NULL);
   RAISE EXCEPTION 'QA_FAIL: usuario externo pudo consultar brechas de otra demo';
  EXCEPTION WHEN OTHERS THEN
   IF SQLERRM LIKE 'QA_FAIL:%' THEN RAISE; END IF;
   IF SQLERRM NOT LIKE '%Demo no disponible%' THEN RAISE; END IF;
  END;
 END IF;
END $$;
RESET ROLE;
ROLLBACK;
SELECT
 (SELECT count(*) FROM public.demo_perfiles_regimen_laboral) perfiles_persistidos,
 (SELECT count(*) FROM public.demo_planillas) planillas_preservadas,
 has_function_privilege('anon','public.brechas_motor_laboral_demo(date,uuid)','EXECUTE') anon_puede_consultar,
 has_table_privilege('authenticated','public.demo_perfiles_regimen_laboral','UPDATE') cliente_edita_perfil;
