-- QA transaccional y reversible: permisos, separación y anomalías históricas.
BEGIN;
SET LOCAL ROLE authenticated;
DO $$
DECLARE
  n integer;
  blocked boolean;
BEGIN
  PERFORM set_config('request.jwt.claim.sub','d2850bba-0f83-4e32-a295-4ca6bdae9c13',true);
  SELECT cantidad INTO STRICT n
  FROM public.auditar_integridad_planilla_demo('2026-11-01')
  WHERE codigo='SNAPSHOTS_PENSION_FALTANTES';
  IF n < 1 THEN RAISE EXCEPTION 'QA_FAIL: no detectó el snapshot histórico ausente'; END IF;
  SELECT requiere_revision INTO STRICT blocked
  FROM public.auditar_integridad_planilla_demo('2026-11-01')
  WHERE codigo='VALIDEZ_LEGAL';
  IF blocked IS DISTINCT FROM true THEN RAISE EXCEPTION 'QA_FAIL: validación legal no bloqueada'; END IF;
  PERFORM set_config('request.jwt.claim.sub','423e91af-410a-4270-bd88-9accfbfde645',true);
  SELECT count(*) INTO n
  FROM public.auditar_integridad_planilla_demo('2026-11-01')
  WHERE codigo='PLANILLA_NO_EXISTE';
  IF n <> 1 THEN RAISE EXCEPTION 'QA_FAIL: filtración de planilla entre cuentas'; END IF;
  BEGIN
    PERFORM 1 FROM public.auditar_integridad_planilla_demo('2026-11-15');
    RAISE EXCEPTION 'QA_FAIL: periodo inválido aceptado';
  EXCEPTION WHEN SQLSTATE '22023' THEN NULL;
  END;
  RAISE NOTICE 'QA_PASS: snapshot ausente detectado, bloqueo legal, aislamiento, fecha';
END $$;
RESET ROLE;
ROLLBACK;

SELECT has_function_privilege('anon','public.auditar_integridad_planilla_demo(date)','EXECUTE') AS anon_no_debe_ejecutar,
       has_function_privilege('authenticated','public.auditar_integridad_planilla_demo(date)','EXECUTE') AS auth_puede_ejecutar;
