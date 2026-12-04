-- QA reversible: una cuenta puede pertenecer a 2 empresas con permisos
-- independientes; retirarla de una NO elimina su otra membresía.
BEGIN;
SELECT set_config('qa.correo_destino',(
  SELECT lower(email) FROM auth.users
  WHERE id='dc689c8e-7237-4647-967e-222932eeebbd'
    AND email_confirmed_at IS NOT NULL),true);
SET LOCAL ROLE authenticated;
DO $qa$
DECLARE
  owner_a uuid:='baaa950c-307f-462c-aea2-7746d905dfcb';
  owner_b uuid:='423e91af-410a-4270-bd88-9accfbfde645';
  invited uuid:='dc689c8e-7237-4647-967e-222932eeebbd';
  company_a uuid:='fd42d2ef-3b3e-4fb7-9c99-cf167eec17cd';
  company_b uuid:='527f74a8-a0ce-4689-b0c7-404435fad350';
  hash_a text:=repeat('7',64);
  hash_b text:=repeat('8',64);
  n integer;
BEGIN
  PERFORM set_config('request.jwt.claim.sub',owner_a::text,true);
  PERFORM * FROM public.crear_invitacion_empresa(
    company_a,current_setting('qa.correo_destino'),'REVISOR',hash_a);
  PERFORM set_config('request.jwt.claim.sub',owner_b::text,true);
  PERFORM * FROM public.crear_invitacion_empresa(
    company_b,current_setting('qa.correo_destino'),'CONTADOR',hash_b);
  PERFORM set_config('request.jwt.claim.sub',invited::text,true);
  SELECT count(*) INTO n FROM public.listar_mis_invitaciones_empresa();
  IF n<>2 THEN RAISE EXCEPTION 'QA_FAIL: invitado no ve 2 ofertas; total %',n; END IF;
  PERFORM public.aceptar_invitacion_empresa(hash_a);
  PERFORM public.aceptar_invitacion_empresa(hash_b);
  SELECT count(*) INTO n FROM public.empresa_usuarios
    WHERE id_usuario=invited AND id_empresa IN (company_a,company_b);
  IF n<>2 THEN RAISE EXCEPTION 'QA_FAIL: no tiene ambas membresías'; END IF;
  SELECT count(*) INTO n FROM public.empresas
    WHERE id_empresa IN (company_a,company_b);
  IF n<>2 THEN RAISE EXCEPTION 'QA_FAIL: RLS ocultó alguna empresa válida'; END IF;
  SELECT count(*) INTO n FROM public.listar_mis_invitaciones_empresa();
  IF n<>0 THEN RAISE EXCEPTION 'QA_FAIL: quedaron ofertas aceptadas pendientes'; END IF;
  IF public.puede_operar_empresa(company_a) OR public.puede_operar_empresa(company_b) THEN
    RAISE EXCEPTION 'QA_FAIL: empresa no verificada permitió nómina real';
  END IF;
  PERFORM set_config('request.jwt.claim.sub',owner_a::text,true);
  PERFORM public.retirar_miembro_empresa(company_a,invited);
  PERFORM set_config('request.jwt.claim.sub',invited::text,true);
  SELECT count(*) INTO n FROM public.empresas WHERE id_empresa=company_a;
  IF n<>0 THEN RAISE EXCEPTION 'QA_FAIL: sigue viendo empresa A retirada'; END IF;
  SELECT count(*) INTO n FROM public.empresas WHERE id_empresa=company_b;
  IF n<>1 THEN RAISE EXCEPTION 'QA_FAIL: retirada A afectó empresa B'; END IF;
  RAISE NOTICE 'QA_PASS: 2 membresías independientes y retirada A sin alterar B';
END $qa$;
ROLLBACK;
SELECT (SELECT count(*) FROM public.empresa_usuarios) membresias_originales,
 (SELECT count(*) FROM app_private.invitaciones_empresa) invitaciones_originales;
