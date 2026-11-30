-- PlanillaFácil Perú: QA reversible de la vía heredada y acceso entre entornos.
-- Requiere los entornos ficticios A/B preparados para las pruebas.
-- No cambia datos de prueba: BEGIN / ROLLBACK.
BEGIN;
SELECT set_config('qa.a_demo',(SELECT id_demo::text FROM public.entornos_demo WHERE id_usuario='d2850bba-0f83-4e32-a295-4ca6bdae9c13'),true);
SELECT set_config('qa.b_demo',(SELECT id_demo::text FROM public.entornos_demo WHERE id_usuario='423e91af-410a-4270-bd88-9accfbfde645'),true);
SELECT set_config('qa.a_worker',(SELECT id_trabajador::text FROM public.demo_trabajadores WHERE id_demo=current_setting('qa.a_demo')::uuid ORDER BY id_trabajador LIMIT 1),true);
SELECT set_config('qa.b_worker',(SELECT id_trabajador::text FROM public.demo_trabajadores WHERE id_demo=current_setting('qa.b_demo')::uuid ORDER BY id_trabajador LIMIT 1),true);
SELECT set_config('qa.b_company',(SELECT id_empresa::text FROM public.empresa_usuarios WHERE id_usuario='423e91af-410a-4270-bd88-9accfbfde645'),true);
SELECT set_config('qa.planillas_antes',(SELECT count(*)::text FROM public.demo_planillas),true);
SELECT set_config('qa.detalles_antes',(SELECT count(*)::text FROM public.demo_planilla_detalle),true);
SET LOCAL ROLE authenticated;
DO $qa$
DECLARE n integer; v boolean;
BEGIN
 PERFORM set_config('request.jwt.claim.sub','d2850bba-0f83-4e32-a295-4ca6bdae9c13',true);
 -- Lectura cruzada denegada.
 SELECT count(*) INTO n FROM public.demo_trabajadores
 WHERE id_trabajador=current_setting('qa.b_worker')::uuid;
 IF n<>0 THEN RAISE EXCEPTION 'QA_FAIL: cuenta A leyó trabajador de B'; END IF;
 -- Escritura cruzada mediante SECURITY DEFINER denegada.
 BEGIN
  PERFORM public.configurar_pension_demo(current_setting('qa.b_worker')::uuid,'ONP',NULL,NULL);
  RAISE EXCEPTION 'QA_FAIL: cuenta A cambió pensión de B';
 EXCEPTION WHEN OTHERS THEN
  IF SQLERRM LIKE 'QA_FAIL:%' THEN RAISE; END IF;
  IF SQLERRM NOT LIKE '%no autorizado%' THEN RAISE; END IF;
 END;
 SELECT public.puede_operar_empresa(current_setting('qa.b_company')::uuid) INTO v;
 IF v THEN RAISE EXCEPTION 'QA_FAIL: cuenta A puede operar empresa B'; END IF;
 -- Probar vía heredada: debe fallar explícitamente SIN crear nada.
 BEGIN
  PERFORM 1 FROM public.generar_planilla_demo('2026-10-01');
  RAISE EXCEPTION 'QA_FAIL: generador antiguo ejecutó';
 EXCEPTION WHEN OTHERS THEN
  IF SQLERRM LIKE 'QA_FAIL:%' THEN RAISE; END IF;
  IF SQLERRM NOT LIKE 'Generador antiguo deshabilitado:%' THEN RAISE; END IF;
 END;
 PERFORM set_config('request.jwt.claim.sub','423e91af-410a-4270-bd88-9accfbfde645',true);
 SELECT count(*) INTO n FROM public.demo_trabajadores
 WHERE id_trabajador=current_setting('qa.a_worker')::uuid;
 IF n<>0 THEN RAISE EXCEPTION 'QA_FAIL: cuenta B leyó trabajador de A'; END IF;
 BEGIN
  PERFORM public.configurar_pension_demo(current_setting('qa.a_worker')::uuid,'ONP',NULL,NULL);
  RAISE EXCEPTION 'QA_FAIL: cuenta B cambió pensión de A';
 EXCEPTION WHEN OTHERS THEN
  IF SQLERRM LIKE 'QA_FAIL:%' THEN RAISE; END IF;
  IF SQLERRM NOT LIKE '%no autorizado%' THEN RAISE; END IF;
 END;
 RAISE NOTICE 'QA_PASS: acceso cruzado de lectura/escritura denegado; generador heredado bloqueado';
END $qa$;
RESET ROLE;
DO $qa$
DECLARE n integer;
BEGIN
 SELECT count(*) INTO n FROM public.demo_planillas;
 IF n::text<>current_setting('qa.planillas_antes') THEN
   RAISE EXCEPTION 'QA_FAIL: total de planillas cambió';
 END IF;
 SELECT count(*) INTO n FROM public.demo_planilla_detalle;
 IF n::text<>current_setting('qa.detalles_antes') THEN
   RAISE EXCEPTION 'QA_FAIL: total de detalles cambió';
 END IF;
 RAISE NOTICE 'QA_PASS: datos históricos y detalles intactos';
END $qa$;
ROLLBACK;
SELECT has_function_privilege('anon','public.generar_planilla_demo(date)','EXECUTE') AS anon_denegado,
 has_function_privilege('authenticated','public.generar_planilla_demo(date)','EXECUTE') AS autenticado_puede_recibir_error_controlado;
