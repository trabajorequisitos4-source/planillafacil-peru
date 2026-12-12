-- QA reversible: rechazo seguro, auditoría, protección de identidad y nuevo envío.
BEGIN;
SELECT set_config('qa.email',(
  SELECT lower(email) FROM auth.users
  WHERE id='dc689c8e-7237-4647-967e-222932eeebbd'::uuid
    AND email_confirmed_at IS NOT NULL
),true);
SET LOCAL ROLE authenticated;
DO $qa$
DECLARE
  v_owner uuid := 'baaa950c-307f-462c-aea2-7746d905dfcb';
  v_invitee uuid := 'dc689c8e-7237-4647-967e-222932eeebbd';
  v_other uuid := '423e91af-410a-4270-bd88-9accfbfde645';
  v_company uuid := 'fd42d2ef-3b3e-4fb7-9c99-cf167eec17cd';
  v_id uuid;
  v_n int;
  v_ok boolean;
BEGIN
  PERFORM set_config('request.jwt.claim.sub',v_owner::text,true);
  SELECT id_invitacion INTO STRICT v_id FROM public.crear_invitacion_empresa(
    v_company,current_setting('qa.email'),'REVISOR',repeat('a',64));

  PERFORM set_config('request.jwt.claim.sub',v_other::text,true);
  BEGIN
    PERFORM public.rechazar_mi_invitacion_empresa(v_id);
    RAISE EXCEPTION 'QA_FAIL: tercero rechazó una invitación ajena';
  EXCEPTION WHEN SQLSTATE '42501' THEN NULL;
  END;

  PERFORM set_config('request.jwt.claim.sub',v_invitee::text,true);
  SELECT count(*) INTO v_n FROM public.listar_mis_invitaciones_empresa()
  WHERE id_invitacion=v_id;
  IF v_n<>1 THEN RAISE EXCEPTION 'QA_FAIL: destinatario no ve la invitación'; END IF;
  SELECT public.rechazar_mi_invitacion_empresa(v_id) INTO v_ok;
  IF v_ok IS DISTINCT FROM true THEN RAISE EXCEPTION 'QA_FAIL: rechazo no confirmado'; END IF;
  SELECT count(*) INTO v_n FROM public.listar_mis_invitaciones_empresa()
  WHERE id_invitacion=v_id;
  IF v_n<>0 THEN RAISE EXCEPTION 'QA_FAIL: rechazo sigue apareciendo como pendiente'; END IF;

  BEGIN
    PERFORM public.aceptar_mi_invitacion_empresa(v_id);
    RAISE EXCEPTION 'QA_FAIL: invitación rechazada aceptada';
  EXCEPTION WHEN SQLSTATE '42501' THEN NULL;
  END;
  BEGIN
    PERFORM public.rechazar_mi_invitacion_empresa(v_id);
    RAISE EXCEPTION 'QA_FAIL: rechazo aceptado dos veces';
  EXCEPTION WHEN SQLSTATE '42501' THEN NULL;
  END;
  PERFORM set_config('request.jwt.claim.sub',v_owner::text,true);
  SELECT count(*) INTO v_n FROM public.listar_invitaciones_empresa(v_company)
  WHERE id_invitacion=v_id AND estado='RECHAZADA';
  IF v_n<>1 THEN RAISE EXCEPTION 'QA_FAIL: dueño no ve rechazo'; END IF;
  SELECT count(*) INTO v_n FROM public.empresa_usuarios
  WHERE id_empresa=v_company AND id_usuario=v_invitee;
  IF v_n<>0 THEN RAISE EXCEPTION 'QA_FAIL: se asignó membresía pese al rechazo'; END IF;
  PERFORM * FROM public.crear_invitacion_empresa(v_company,current_setting('qa.email'),
                                                'REVISOR',repeat('b',64));
  RAISE NOTICE 'QA_PASS: rechazo por destinatario, auditoría e invitación nueva posible';
END $qa$;
RESET ROLE;
DO $audit$
DECLARE v_n int;
BEGIN
  SELECT count(*) INTO v_n FROM app_private.invitaciones_empresa
  WHERE estado='RECHAZADA'
    AND rechazado_por='dc689c8e-7237-4647-967e-222932eeebbd'
    AND rechazado_en IS NOT NULL;
  IF v_n<>1 THEN RAISE EXCEPTION 'QA_FAIL: rechazo sin auditoría interna'; END IF;
  RAISE NOTICE 'QA_PASS: rechazo auditado internamente';
END $audit$;
ROLLBACK;
SELECT (SELECT count(*) FROM app_private.invitaciones_empresa) AS invitaciones_persistidas,
  (SELECT count(*) FROM public.empresa_usuarios) AS membresias_persistidas,
  has_function_privilege('anon','public.rechazar_mi_invitacion_empresa(uuid)','EXECUTE') AS anon_rechazar;
