-- QA: historial aislado por correo verificado, sin conservar invitaciones.
BEGIN;
SELECT set_config('qa.correo', (
  SELECT lower(email) FROM auth.users
  WHERE id='dc689c8e-7237-4647-967e-222932eeebbd'
    AND email_confirmed_at IS NOT NULL
),true);
SET LOCAL ROLE authenticated;
DO $qa$
DECLARE
  owner_id uuid:='baaa950c-307f-462c-aea2-7746d905dfcb';
  recipient_id uuid:='dc689c8e-7237-4647-967e-222932eeebbd';
  other_id uuid:='423e91af-410a-4270-bd88-9accfbfde645';
  company_id uuid:='fd42d2ef-3b3e-4fb7-9c99-cf167eec17cd';
  first_id uuid;
  second_id uuid;
  n integer;
BEGIN
  PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
  SELECT id_invitacion INTO STRICT first_id FROM public.crear_invitacion_empresa(
    company_id,current_setting('qa.correo'),'REVISOR',repeat('c',64));
  PERFORM set_config('request.jwt.claim.sub',recipient_id::text,true);
  PERFORM public.rechazar_mi_invitacion_empresa(first_id);
  PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
  SELECT id_invitacion INTO STRICT second_id FROM public.crear_invitacion_empresa(
    company_id,current_setting('qa.correo'),'REVISOR',repeat('d',64));
  PERFORM public.revocar_invitacion_empresa(second_id);

  SELECT count(*) INTO n FROM public.historial_mis_invitaciones_empresa();
  IF n<>0 THEN RAISE EXCEPTION 'QA_FAIL: propietario ve invitaciones ajenas'; END IF;
  PERFORM set_config('request.jwt.claim.sub',other_id::text,true);
  SELECT count(*) INTO n FROM public.historial_mis_invitaciones_empresa();
  IF n<>0 THEN RAISE EXCEPTION 'QA_FAIL: tercero ve invitaciones ajenas'; END IF;

  PERFORM set_config('request.jwt.claim.sub',recipient_id::text,true);
  SELECT count(*) INTO n FROM public.historial_mis_invitaciones_empresa()
  WHERE (id_invitacion=first_id AND estado='RECHAZADA')
     OR (id_invitacion=second_id AND estado='REVOCADA');
  IF n<>2 THEN RAISE EXCEPTION 'QA_FAIL: destinatario no ve estados históricos correctos'; END IF;
  SELECT count(*) INTO n FROM public.listar_mis_invitaciones_empresa();
  IF n<>0 THEN RAISE EXCEPTION 'QA_FAIL: historial reapareció en pendientes'; END IF;
  RAISE NOTICE 'QA_PASS: historial sin tokens, solo destinatario y sin pendientes falsos';
END $qa$;
ROLLBACK;
SELECT (SELECT count(*) FROM app_private.invitaciones_empresa) AS invitaciones_persistidas,
 has_function_privilege('anon','public.historial_mis_invitaciones_empresa()','EXECUTE') AS anon_puede_ver_historial;
