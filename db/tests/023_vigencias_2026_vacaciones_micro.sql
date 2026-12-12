-- 2026 completo: RMV por periodos y vacaciones de microempresa con prueba reversible.
BEGIN;
SELECT set_config('qa.worker',(SELECT id_trabajador::text FROM public.demo_trabajadores
 WHERE nombres='CARLOS' AND apellidos='RAMIREZ' LIMIT 1),true);
SELECT set_config('qa.owner',(SELECT id_usuario::text FROM public.entornos_demo LIMIT 1),true);
UPDATE public.demo_trabajadores
 SET fecha_ingreso='2025-01-01'
 WHERE id_trabajador=current_setting('qa.worker')::uuid;
SET LOCAL ROLE authenticated;
DO $$
DECLARE w uuid:=current_setting('qa.worker')::uuid;v numeric; n integer;
BEGIN
 PERFORM set_config('request.jwt.claim.sub',current_setting('qa.owner'),true);
 SELECT valor INTO STRICT v FROM public.demo_parametros_legales_referencia
 WHERE codigo='RMV' AND vigente_desde<='2026-01-01' AND vigente_hasta>'2026-01-01';
 IF v<>1130 THEN RAISE EXCEPTION 'QA_FAIL: RMV enero'; END IF;
 SELECT valor INTO STRICT v FROM public.demo_parametros_legales_referencia
 WHERE codigo='RMV' AND vigente_desde<='2026-10-01' AND vigente_hasta>'2026-10-01';
 IF v<>1230 THEN RAISE EXCEPTION 'QA_FAIL: RMV octubre'; END IF;
 PERFORM public.configurar_perfil_laboral_demo(
 w,'MICRO_REMYPE',8,false,false,'Revisión ficticia: sin aprobación REMYPE');
 SELECT monto_referencial INTO STRICT v FROM public.simular_componentes_laborales_demo(
 w,'2026-01-01','{"meses_completos":6}'::jsonb)
 WHERE componente='VACACIONES_DIAS_PROPORCIONALES';
 IF v<>7.50 THEN RAISE EXCEPTION 'QA_FAIL: micro vacaciones esperaba 7.5, recibió %',v; END IF;
 SELECT count(*) INTO n FROM public.simular_componentes_laborales_demo(
 w,'2026-01-01','{"meses_completos":6}'::jsonb);
 IF n<>11 THEN RAISE EXCEPTION 'QA_FAIL: faltan componentes enero'; END IF;
 IF EXISTS(SELECT 1 FROM public.simular_componentes_laborales_demo(
 w,'2026-01-01','{"meses_completos":6}'::jsonb)
 WHERE componente IN('CTS_REFERENCIAL','GRATIFICACION_REFERENCIAL')
 AND monto_referencial IS NOT NULL) THEN
  RAISE EXCEPTION 'QA_FAIL: micro no debe inferir beneficios sin historial';
 END IF;
 SELECT count(*) INTO n FROM public.demo_parametros_legales_referencia
 WHERE codigo='RMV' AND vigente_desde<='2027-01-01' AND vigente_hasta>'2027-01-01';
 IF n<>0 THEN RAISE EXCEPTION 'QA_FAIL: tasa 2027 inventada'; END IF;
END $$;
RESET ROLE;
ROLLBACK;
SELECT (SELECT count(*) FROM public.demo_perfiles_regimen_laboral) perfiles_persistidos,
 (SELECT count(*) FROM public.demo_planillas) planillas_conservadas,
 (SELECT fecha_ingreso FROM public.demo_trabajadores
  WHERE nombres='CARLOS' AND apellidos='RAMIREZ') ingreso_real_preservado;