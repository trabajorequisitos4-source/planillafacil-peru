-- QA negativo de aprobación normativa: sin privilegios no se pueden
-- aprobar versiones ni leer la lista reservada de tasas pendientes.
BEGIN;
SET LOCAL ROLE authenticated;
DO $qa$
DECLARE
  u uuid;
BEGIN
  FOREACH u IN ARRAY ARRAY[
    'd2850bba-0f83-4e32-a295-4ca6bdae9c13'::uuid,
    '423e91af-410a-4270-bd88-9accfbfde645'::uuid
  ] LOOP
    PERFORM set_config('request.jwt.claim.sub',u::text,true);

    IF public.es_aprobador_laboral() THEN
      RAISE EXCEPTION 'QA_FAIL: cuenta de prueba elevada a aprobador';
    END IF;

    BEGIN
      PERFORM public.aprobar_version_laboral(NULL::uuid);
      RAISE EXCEPTION 'QA_FAIL: cuenta no autorizada puede aprobar tasas';
    EXCEPTION WHEN OTHERS THEN
      IF SQLERRM LIKE 'QA_FAIL:%' THEN RAISE; END IF;
      IF SQLERRM NOT LIKE 'No autorizado para aprobar parametros' THEN
        RAISE EXCEPTION 'QA_FAIL: fallo inesperado aprobacion: %',SQLERRM;
      END IF;
    END;

    BEGIN
      PERFORM * FROM public.listar_tasas_laborales_pendientes();
      RAISE EXCEPTION 'QA_FAIL: cuenta no autorizada lista tasas pendientes';
    EXCEPTION WHEN OTHERS THEN
      IF SQLERRM LIKE 'QA_FAIL:%' THEN RAISE; END IF;
      IF SQLERRM NOT LIKE 'No autorizado para consultar tasas pendientes' THEN
        RAISE EXCEPTION 'QA_FAIL: fallo inesperado lectura: %',SQLERRM;
      END IF;
    END;
  END LOOP;
  RAISE NOTICE 'QA_PASS: dos cuentas sin privilegios de aprobación ni lectura reservada';
END $qa$;
ROLLBACK;
