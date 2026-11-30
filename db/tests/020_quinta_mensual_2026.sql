-- Suite reversible de retención mensual referencial de quinta SUNAT.
BEGIN;
-- Dato transitorio únicamente para probar enero/setiembre; se revierte.
UPDATE public.demo_trabajadores
SET fecha_ingreso=DATE '2025-01-01'
WHERE nombres='CARLOS' AND apellidos='RAMIREZ';

SELECT set_config('qa.owner',(SELECT id_usuario::text FROM public.entornos_demo LIMIT 1),true);
SELECT set_config('qa.reviewer',(SELECT id::text FROM auth.users
 WHERE lower(email)='josefh.patri@gmail.com'),true);
SELECT set_config('qa.worker',(SELECT id_trabajador::text FROM public.demo_trabajadores
 WHERE nombres='CARLOS' AND apellidos='RAMIREZ'),true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE w uuid:=current_setting('qa.worker')::uuid;v record;
BEGIN
 PERFORM set_config('request.jwt.claim.sub',current_setting('qa.owner'),true);

 SELECT * INTO STRICT v FROM public.simular_quinta_mensual_demo(w,'2026-01-01',6000,0,0,0);
 IF v.divisor_sunat<>12 OR v.impuesto_anual_estimado<>3040
 OR v.retencion_mensual_referencial<>253.33 THEN
 RAISE EXCEPTION 'QA_FAIL: enero: %',row_to_json(v);END IF;

 SELECT * INTO STRICT v FROM public.simular_quinta_mensual_demo(w,'2026-09-01',10000,80000,0,4000);
 IF v.divisor_sunat<>4 OR v.impuesto_anual_estimado<>9760
 OR v.retencion_mensual_referencial<>1440 THEN
 RAISE EXCEPTION 'QA_FAIL: setiembre: %',row_to_json(v);END IF;

 SELECT * INTO STRICT v FROM public.simular_quinta_mensual_demo(w,'2026-12-01',10000,110000,0,9000);
 IF v.divisor_sunat<>1 OR v.retencion_mensual_referencial<>760 THEN
 RAISE EXCEPTION 'QA_FAIL: diciembre: %',row_to_json(v);END IF;

 BEGIN
 PERFORM 1 FROM public.simular_quinta_mensual_demo(w,'2027-01-01',6000,0,0,0);
 RAISE EXCEPTION 'QA_FAIL: inventó UIT 2027';
 EXCEPTION WHEN OTHERS THEN
  IF SQLERRM LIKE 'QA_FAIL:%' THEN RAISE; END IF;
  IF SQLERRM NOT LIKE '%UIT validada%' THEN RAISE; END IF;
 END;
 BEGIN
 PERFORM 1 FROM public.simular_quinta_mensual_demo(w,'2026-01-01',6000,0,0,100);
 RAISE EXCEPTION 'QA_FAIL: corte enero';
 EXCEPTION WHEN OTHERS THEN
  IF SQLERRM LIKE 'QA_FAIL:%' THEN RAISE; END IF;
  IF SQLERRM NOT LIKE '%retenciones de corte deben ser cero%' THEN RAISE; END IF;
 END;

 PERFORM set_config('request.jwt.claim.sub',current_setting('qa.reviewer'),true);
 BEGIN
 PERFORM 1 FROM public.simular_quinta_mensual_demo(w,'2026-09-01',10000,80000,0,4000);
 RAISE EXCEPTION 'QA_FAIL: acceso ajeno';
 EXCEPTION WHEN OTHERS THEN
  IF SQLERRM LIKE 'QA_FAIL:%' THEN RAISE; END IF;
  IF SQLERRM NOT LIKE '%no autorizado%' THEN RAISE; END IF;
 END;
END $$;
RESET ROLE;
ROLLBACK;

SELECT
(SELECT count(*) FROM public.demo_planillas) AS planillas_conservadas,
(SELECT fecha_ingreso FROM public.demo_trabajadores
 WHERE nombres='CARLOS' AND apellidos='RAMIREZ') AS fecha_ingreso_original,
has_function_privilege('anon',
 'public.simular_quinta_mensual_demo(uuid,date,numeric,numeric,numeric,numeric)',
 'EXECUTE') AS anon_ejecuta;