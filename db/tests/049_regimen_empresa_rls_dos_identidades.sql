-- QA reversible de fuga de metadatos empresariales. No altera datos.
BEGIN;
SET LOCAL ROLE authenticated;
DO $qa$
DECLARE
  empresa_a uuid:='fd42d2ef-3b3e-4fb7-9c99-cf167eec17cd';
  empresa_b uuid:='527f74a8-a0ce-4689-b0c7-404435fad350';
  dueno_a uuid:='baaa950c-307f-462c-aea2-7746d905dfcb';
  dueno_b uuid:='423e91af-410a-4270-bd88-9accfbfde645';
  propio text;
  ajeno text;
BEGIN
  PERFORM set_config('request.jwt.claim.sub',dueno_a::text,true);
  propio:=public.regimen_para_trabajador(empresa_a,'2026-11-01');
  ajeno:=public.regimen_para_trabajador(empresa_b,'2026-11-01');
  IF propio IS NULL THEN RAISE EXCEPTION 'QA_FAIL: A no puede consultar su propia empresa'; END IF;
  IF ajeno IS NOT NULL THEN RAISE EXCEPTION 'QA_FAIL: A conoce régimen de empresa B (%)',ajeno; END IF;

  PERFORM set_config('request.jwt.claim.sub',dueno_b::text,true);
  propio:=public.regimen_para_trabajador(empresa_b,'2026-11-01');
  ajeno:=public.regimen_para_trabajador(empresa_a,'2026-11-01');
  IF propio IS NULL THEN RAISE EXCEPTION 'QA_FAIL: B no puede consultar su propia empresa'; END IF;
  IF ajeno IS NOT NULL THEN RAISE EXCEPTION 'QA_FAIL: B conoce régimen de empresa A (%)',ajeno; END IF;
  RAISE NOTICE 'QA_PASS: régimen calculado solo para la empresa visible por RLS';
END $qa$;
RESET ROLE;
ROLLBACK;
SELECT (SELECT prosecdef FROM pg_proc WHERE oid='public.regimen_para_trabajador(uuid,date)'::regprocedure) AS privilegio_definidor_no_deseado,
 has_function_privilege('anon','public.regimen_para_trabajador(uuid,date)','EXECUTE') AS anon_puede_ejecutar;
