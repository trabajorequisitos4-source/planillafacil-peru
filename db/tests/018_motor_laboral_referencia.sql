-- Pruebas reversibles del motor laboral referencial; no generan planillas.
BEGIN;
SELECT set_config('qa.owner',(SELECT id_usuario::text FROM public.entornos_demo LIMIT 1),true);
SELECT set_config('qa.revisor',(SELECT id::text FROM auth.users WHERE lower(email)='josefh.patri@gmail.com'),true);
SELECT set_config('qa.worker',(SELECT id_trabajador::text FROM public.demo_trabajadores
 WHERE nombres='CARLOS' AND apellidos='RAMIREZ'),true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE w uuid:=current_setting('qa.worker')::uuid;v numeric;n integer;st text;
BEGIN
 PERFORM set_config('request.jwt.claim.sub',current_setting('qa.owner'),true);
 SELECT count(*) INTO n FROM public.simular_componentes_laborales_demo(w,'2026-11-01','{}');
 IF n<>11 THEN RAISE EXCEPTION 'QA_FAIL: 11 componentes requeridos'; END IF;
 SELECT monto_referencial,estado INTO STRICT v,st FROM public.simular_componentes_laborales_demo(
 w,'2026-11-01','{}') WHERE componente='ESSALUD_EMPLEADOR';
 IF v IS NOT NULL OR st<>'REQUIERE_DATOS' THEN RAISE EXCEPTION 'QA_FAIL: EsSalud sin perfil'; END IF;

 PERFORM public.configurar_perfil_laboral_demo(w,'GENERAL_728',8,true,false,
 'Solo perfil ficticio en transacción de prueba, no verificado');
 IF (SELECT monto_referencial FROM public.simular_componentes_laborales_demo(w,'2026-11-01','{}')
 WHERE componente='ESSALUD_EMPLEADOR') IS NOT NULL THEN
  RAISE EXCEPTION 'QA_FAIL: EsSalud sin base explicita'; END IF;
 IF (SELECT monto_referencial FROM public.simular_componentes_laborales_demo(w,'2026-11-01',
 '{"base_essalud":1500}')
 WHERE componente='ESSALUD_EMPLEADOR') IS NOT NULL THEN
  RAISE EXCEPTION 'QA_FAIL: base menor a sueldo + familia'; END IF;
 IF (SELECT monto_referencial FROM public.simular_componentes_laborales_demo(w,'2026-11-01',
 '{"base_essalud":1623}')
 WHERE componente='ESSALUD_EMPLEADOR')<>146.07 THEN RAISE EXCEPTION 'QA_FAIL: EsSalud 146.07'; END IF;
 IF (SELECT monto_referencial FROM public.simular_componentes_laborales_demo(w,'2026-11-01','{}')
 WHERE componente='ASIGNACION_FAMILIAR')<>123 THEN RAISE EXCEPTION 'QA_FAIL: asignación familiar'; END IF;
 IF (SELECT monto_referencial FROM public.simular_componentes_laborales_demo(w,'2026-11-01',
 '{"horas_extra_25":2,"horas_extra_35":1}')
 WHERE componente='SOBRETIEMPO')<>24.06 THEN RAISE EXCEPTION 'QA_FAIL: sobretiempo'; END IF;
 IF (SELECT monto_referencial FROM public.simular_componentes_laborales_demo(w,'2026-11-01',
 '{"ingreso_quinta_anual":100000}')
 WHERE componente='RENTA_QUINTA_ANUAL')<>6960 THEN RAISE EXCEPTION 'QA_FAIL: impuesto anual'; END IF;
 IF (SELECT monto_referencial FROM public.simular_componentes_laborales_demo(w,'2026-11-01',
 '{"meses_completos":3,"gratificacion_anterior":0}')
 WHERE componente='CTS_REFERENCIAL')<>405.75 THEN RAISE EXCEPTION 'QA_FAIL: CTS'; END IF;
 IF (SELECT monto_referencial FROM public.simular_componentes_laborales_demo(w,'2026-11-01',
 '{"meses_completos":3}') WHERE componente='GRATIFICACION_REFERENCIAL')<>811.50 THEN
 RAISE EXCEPTION 'QA_FAIL: gratificación'; END IF;
 IF (SELECT monto_referencial FROM public.simular_componentes_laborales_demo(w,'2026-11-01',
 '{"meses_completos":3}') WHERE componente='VACACIONES_DIAS_PROPORCIONALES')<>7.50 THEN
 RAISE EXCEPTION 'QA_FAIL: vacaciones'; END IF;

 PERFORM public.configurar_perfil_laboral_demo(w,'MICRO_REMYPE',8,false,true,'No inferir derecho cero');
 IF EXISTS(SELECT 1 FROM public.simular_componentes_laborales_demo(w,'2026-11-01',
 '{"meses_completos":3}') WHERE componente IN('CTS_REFERENCIAL','GRATIFICACION_REFERENCIAL')
 AND monto_referencial IS NOT NULL) THEN RAISE EXCEPTION 'QA_FAIL: cero ficticio de micro'; END IF;
 IF EXISTS(SELECT 1 FROM public.simular_componentes_laborales_demo(w,'2026-11-01','{}')
 WHERE componente IN('TARDANZA_INASISTENCIA_LICENCIA','LIQUIDACION_POR_CESE')
 AND (estado<>'BLOQUEADO' OR monto_referencial IS NOT NULL)) THEN
 RAISE EXCEPTION 'QA_FAIL: descuento/cese activo'; END IF;
 SELECT count(*) INTO n FROM public.simular_componentes_laborales_demo(w,'2027-01-01','{}');
 IF n<>1 THEN RAISE EXCEPTION 'QA_FAIL: inventó parámetros 2027'; END IF;
 BEGIN
  PERFORM 1 FROM public.simular_componentes_laborales_demo(
  w,'2026-11-01','{"descuento_automatico":100}');
  RAISE EXCEPTION 'QA_FAIL: descuento arbitrario';
 EXCEPTION WHEN OTHERS THEN
  IF SQLERRM LIKE 'QA_FAIL:%' THEN RAISE; END IF;
  IF SQLERRM NOT ILIKE '%admiten retenciones%' THEN RAISE; END IF;
 END;
 BEGIN
  PERFORM 1 FROM public.simular_componentes_laborales_demo(
  w,'2026-11-01','{"horas_extra_25":3}');
  RAISE EXCEPTION 'QA_FAIL: horas extra fuera de rango';
 EXCEPTION WHEN OTHERS THEN
  IF SQLERRM LIKE 'QA_FAIL:%' THEN RAISE; END IF;
  IF SQLERRM NOT ILIKE '%fuera de rango%' THEN RAISE; END IF;
 END;
 PERFORM set_config('request.jwt.claim.sub',current_setting('qa.revisor'),true);
 BEGIN
  PERFORM 1 FROM public.simular_componentes_laborales_demo(w,'2026-11-01','{}');
  RAISE EXCEPTION 'QA_FAIL: simulación ajena';
 EXCEPTION WHEN OTHERS THEN
  IF SQLERRM LIKE 'QA_FAIL:%' THEN RAISE; END IF;
  IF SQLERRM NOT ILIKE '%demo no disponible%' THEN RAISE; END IF;
 END;
 BEGIN
  PERFORM public.configurar_perfil_laboral_demo(w,'GENERAL_728',8,false,false,'Intento ajeno');
  RAISE EXCEPTION 'QA_FAIL: perfil ajeno';
 EXCEPTION WHEN OTHERS THEN
  IF SQLERRM LIKE 'QA_FAIL:%' THEN RAISE; END IF;
  IF SQLERRM NOT ILIKE '%no disponible%' THEN RAISE; END IF;
 END;
END $$;
RESET ROLE;
ROLLBACK;
SELECT (SELECT count(*) FROM public.demo_perfiles_regimen_laboral) AS perfiles_persistidos,
(SELECT count(*) FROM public.demo_planillas) AS planillas_conservadas,
(SELECT count(*) FROM public.demo_trabajadores) AS trabajadores_conservados,
has_table_privilege('authenticated','public.demo_perfiles_regimen_laboral','INSERT') AS cliente_inserta,
has_function_privilege('anon','public.simular_componentes_laborales_demo(uuid,date,jsonb)','EXECUTE') AS anon_simula;