-- Regresión reversible: un periodo puede estar pensionariamente listo, pero
-- la emisión integral permanece BLOQUEADA por falta de reglas laborales aprobadas.
BEGIN;
SELECT set_config('request.jwt.claim.sub',
 (SELECT id_usuario::text FROM public.entornos_demo LIMIT 1),true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE
 v_total integer;
 v_bloqueos integer;
 v_noviembre text;
 v_diciembre text;
BEGIN
 SELECT count(*),count(*) FILTER(WHERE bloquea_emision)
 INTO v_total,v_bloqueos
 FROM public.diagnostico_previo_planilla_demo(DATE '2026-11-01');
 IF v_total<>4 OR v_bloqueos<1 THEN
  RAISE EXCEPTION 'QA_FAIL: diagnóstico incompleto o sin bloqueos';
 END IF;
 SELECT resultado INTO STRICT v_noviembre
 FROM public.diagnostico_previo_planilla_demo(DATE '2026-11-01')
 WHERE control='PENSIONES';
 SELECT resultado INTO STRICT v_diciembre
 FROM public.diagnostico_previo_planilla_demo(DATE '2026-12-01')
 WHERE control='PENSIONES';
 IF v_noviembre<>'OK' OR v_diciembre<>'BLOQUEADO' THEN
  RAISE EXCEPTION 'QA_FAIL: estado pensionario incongruente % / %',
  v_noviembre,v_diciembre;
 END IF;
 IF NOT EXISTS(
  SELECT 1 FROM public.diagnostico_previo_planilla_demo(DATE '2026-11-01')
  WHERE control='REGLAS_LABORALES' AND bloquea_emision
 ) THEN
  RAISE EXCEPTION 'QA_FAIL: reglas pendientes no bloquean emisión';
 END IF;
END $$;
RESET ROLE;
ROLLBACK;

SELECT set_config('request.jwt.claim.sub',
 (SELECT id::text FROM auth.users WHERE lower(email)='josefh.patri@gmail.com'),true);
SET ROLE authenticated;
DO $$
BEGIN
 BEGIN
  PERFORM 1 FROM public.diagnostico_previo_planilla_demo('2026-11-01');
  RAISE EXCEPTION 'QA_FAIL: usuario ajeno pudo consultar';
 EXCEPTION WHEN OTHERS THEN
  IF SQLERRM LIKE 'QA_FAIL:%' THEN RAISE; END IF;
  IF SQLERRM NOT LIKE '%Demo no disponible%' THEN RAISE; END IF;
 END;
END $$;
RESET ROLE;
SELECT has_function_privilege('anon','public.diagnostico_previo_planilla_demo(date)','EXECUTE')
 AS anon_puede_ejecutar,
 (SELECT count(*) FROM public.demo_planillas) AS planillas_conservadas;
