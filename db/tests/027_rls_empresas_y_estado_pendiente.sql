-- QA reversible: aislamiento de membresías y empresas pendientes.
-- Las dos empresas del entorno QA están PENDIENTE y no deben operar nóminas.
BEGIN;
SELECT set_config('qa.company_a',(SELECT eu.id_empresa::text FROM public.empresa_usuarios eu WHERE eu.id_usuario='baaa950c-307f-462c-aea2-7746d905dfcb' LIMIT 1),true);
SELECT set_config('qa.company_b',(SELECT eu.id_empresa::text FROM public.empresa_usuarios eu WHERE eu.id_usuario='423e91af-410a-4270-bd88-9accfbfde645' LIMIT 1),true);
SET LOCAL ROLE authenticated;
DO $test$
DECLARE n integer; puede boolean;
BEGIN
  PERFORM set_config('request.jwt.claim.sub','baaa950c-307f-462c-aea2-7746d905dfcb',true);
  SELECT count(*) INTO n FROM public.empresas WHERE id_empresa=current_setting('qa.company_b')::uuid;
  IF n<>0 THEN RAISE EXCEPTION 'QA_FAIL A: empresa B visible'; END IF;
  SELECT count(*) INTO n FROM public.empresas WHERE id_empresa=current_setting('qa.company_a')::uuid;
  IF n<>1 THEN RAISE EXCEPTION 'QA_FAIL A: empresa propia invisible'; END IF;
  SELECT count(*) INTO n FROM public.empresa_usuarios WHERE id_empresa=current_setting('qa.company_b')::uuid;
  IF n<>0 THEN RAISE EXCEPTION 'QA_FAIL A: membresías de B visibles'; END IF;
  SELECT public.puede_operar_empresa(current_setting('qa.company_a')::uuid) INTO puede;
  IF puede THEN RAISE EXCEPTION 'QA_FAIL A: puede operar empresa pendiente'; END IF;
  PERFORM set_config('request.jwt.claim.sub','423e91af-410a-4270-bd88-9accfbfde645',true);
  SELECT count(*) INTO n FROM public.empresas WHERE id_empresa=current_setting('qa.company_a')::uuid;
  IF n<>0 THEN RAISE EXCEPTION 'QA_FAIL B: empresa A visible'; END IF;
  SELECT count(*) INTO n FROM public.empresas WHERE id_empresa=current_setting('qa.company_b')::uuid;
  IF n<>1 THEN RAISE EXCEPTION 'QA_FAIL B: empresa propia invisible'; END IF;
  SELECT count(*) INTO n FROM public.empresa_usuarios WHERE id_empresa=current_setting('qa.company_a')::uuid;
  IF n<>0 THEN RAISE EXCEPTION 'QA_FAIL B: membresías de A visibles'; END IF;
  SELECT public.puede_operar_empresa(current_setting('qa.company_b')::uuid) INTO puede;
  IF puede THEN RAISE EXCEPTION 'QA_FAIL B: puede operar empresa pendiente'; END IF;
  RAISE NOTICE 'QA_PASS: RLS empresarial bidireccional y bloqueo por estado pendiente';
END $test$;
ROLLBACK;
