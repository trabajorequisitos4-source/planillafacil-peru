-- QA transaccional del centro de notificaciones empresariales.
-- No persiste invitaciones, aceptaciones ni nuevas membresías.
BEGIN;
SELECT set_config('qa.destinatario',
  (SELECT lower(email) FROM auth.users
   WHERE id='dc689c8e-7237-4647-967e-222932eeebbd'
     AND email_confirmed_at IS NOT NULL),true);
SET LOCAL ROLE authenticated;
DO $qa$
DECLARE
  v_owner uuid := 'baaa950c-307f-462c-aea2-7746d905dfcb';
  v_invitee uuid := 'dc689c8e-7237-4647-967e-222932eeebbd';
  v_other uuid := '423e91af-410a-4270-bd88-9accfbfde645';
  v_company uuid := 'fd42d2ef-3b3e-4fb7-9c99-cf167eec17cd';
  v_id uuid;
  v_count integer;
  v_ok boolean;
BEGIN
  PERFORM set_config('request.jwt.claim.sub',v_owner::text,true);
  SELECT id_invitacion INTO STRICT v_id
  FROM public.crear_invitacion_empresa(v_company,current_setting('qa.destinatario'),'REVISOR',repeat('7',64));
  SELECT count(*) INTO v_count FROM public.listar_mis_invitaciones_empresa();
  IF v_count<>0 THEN RAISE EXCEPTION 'QA_FAIL: el propietario ve invitaciones ajenas'; END IF;

  PERFORM set_config('request.jwt.claim.sub',v_other::text,true);
  SELECT count(*) INTO v_count FROM public.listar_mis_invitaciones_empresa();
  IF v_count<>0 THEN RAISE EXCEPTION 'QA_FAIL: otra cuenta ve invitación ajena'; END IF;
  BEGIN
    PERFORM public.aceptar_mi_invitacion_empresa(v_id);
    RAISE EXCEPTION 'QA_FAIL: cuenta incorrecta aceptó invitación';
  EXCEPTION WHEN SQLSTATE '42501' THEN NULL;
  END;

  PERFORM set_config('request.jwt.claim.sub',v_invitee::text,true);
  SELECT count(*) INTO v_count FROM public.listar_mis_invitaciones_empresa()
  WHERE id_invitacion=v_id AND rol='REVISOR';
  IF v_count<>1 THEN RAISE EXCEPTION 'QA_FAIL: destinatario no vio su invitación'; END IF;
  SELECT public.aceptar_mi_invitacion_empresa(v_id) INTO v_ok;
  IF v_ok IS DISTINCT FROM true THEN RAISE EXCEPTION 'QA_FAIL: destinatario no pudo aceptar'; END IF;
  SELECT count(*) INTO v_count FROM public.empresa_usuarios
  WHERE id_empresa=v_company AND id_usuario=v_invitee;
  IF v_count<>1 THEN RAISE EXCEPTION 'QA_FAIL: falta membresía exacta'; END IF;
  SELECT count(*) INTO v_count FROM public.listar_mis_invitaciones_empresa();
  IF v_count<>0 THEN RAISE EXCEPTION 'QA_FAIL: invitación utilizada continúa pendiente'; END IF;
  BEGIN
    PERFORM public.aceptar_mi_invitacion_empresa(v_id);
    RAISE EXCEPTION 'QA_FAIL: invitación reutilizada';
  EXCEPTION WHEN SQLSTATE '42501' THEN NULL;
  END;
  IF public.puede_operar_empresa(v_company) THEN
    RAISE EXCEPTION 'QA_FAIL: el revisor puede operar planillas reales';
  END IF;
  RAISE NOTICE 'QA_PASS: notificaciones solo al correo confirmado, aceptación exclusiva y un solo uso';
END $qa$;
ROLLBACK;
SELECT has_function_privilege('anon','public.listar_mis_invitaciones_empresa()','EXECUTE') AS anon_bandeja,
  has_function_privilege('anon','public.aceptar_mi_invitacion_empresa(uuid)','EXECUTE') AS anon_aceptar,
  (SELECT count(*) FROM app_private.invitaciones_empresa) AS invitaciones_tras_rollback,
  (SELECT count(*) FROM public.empresa_usuarios) AS membresias_tras_rollback;
