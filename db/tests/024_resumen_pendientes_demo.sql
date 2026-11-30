-- QA reversible del diagnóstico central (no escribe registros).
-- Dos cuentas de prueba con entornos independientes; compara 6 vs 8 trabajadores.
BEGIN;
SET LOCAL statement_timeout='25s';
SET LOCAL ROLE authenticated;

DO $test$
DECLARE
  a uuid := 'd2850bba-0f83-4e32-a295-4ca6bdae9c13';
  b uuid := '423e91af-410a-4270-bd88-9accfbfde645';
  n integer;
  bloqueado boolean;
BEGIN
  PERFORM set_config('request.jwt.claim.sub',a::text,true);
  SELECT cantidad INTO STRICT n
  FROM public.resumen_pendientes_planilla_demo('2026-11-01')
  WHERE codigo='TRABAJADORES';
  IF n<>6 THEN RAISE EXCEPTION 'QA_FAIL A: se esperaban 6, encontrado %',n; END IF;

  SELECT bloquea_emision INTO STRICT bloqueado
  FROM public.resumen_pendientes_planilla_demo('2026-11-01')
  WHERE codigo='EMISION_OFICIAL';
  IF bloqueado IS DISTINCT FROM true THEN RAISE EXCEPTION 'QA_FAIL: emisión no bloqueada'; END IF;

  PERFORM set_config('request.jwt.claim.sub',b::text,true);
  SELECT cantidad INTO STRICT n
  FROM public.resumen_pendientes_planilla_demo('2026-11-01')
  WHERE codigo='TRABAJADORES';
  IF n<>8 THEN RAISE EXCEPTION 'QA_FAIL B: se esperaban 8, encontrado %',n; END IF;

  SELECT count(*) INTO n
  FROM public.resumen_pendientes_planilla_demo('2026-11-01');
  IF n<>5 THEN RAISE EXCEPTION 'QA_FAIL: 5 comprobaciones esperadas, hay %',n; END IF;

  BEGIN
    PERFORM 1 FROM public.resumen_pendientes_planilla_demo('2026-11-15');
    RAISE EXCEPTION 'QA_FAIL: periodo con día 15 aceptado';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'QA_FAIL:%' THEN RAISE; END IF;
  END;

  RAISE NOTICE 'QA_PASS: aislamientos A/B, periodo, bloqueo de emisión';
END $test$;

RESET ROLE;
ROLLBACK;

-- Comprobación de permisos: nunca ejecutar mediante anon.
SELECT has_function_privilege('anon','public.resumen_pendientes_planilla_demo(date)','EXECUTE') AS acceso_anon_debe_ser_false,
       has_function_privilege('authenticated','public.resumen_pendientes_planilla_demo(date)','EXECUTE') AS acceso_auth_debe_ser_true;
