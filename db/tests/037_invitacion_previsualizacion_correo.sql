-- QA reversible: el detalle de la invitación solo es visible con el
-- token y el MISMO correo confirmado. Sin filtrar datos a terceros.
BEGIN;
SELECT set_config('qa.correo_verificado',
  (SELECT lower(email) FROM auth.users
   WHERE id='dc689c8e-7237-4647-967e-222932eeebbd'
     AND email_confirmed_at IS NOT NULL),true);
SET LOCAL ROLE authenticated;
DO $qa$
DECLARE
  v_dueno uuid := 'baaa950c-307f-462c-aea2-7746d905dfcb';
  v_invitado uuid := 'dc689c8e-7237-4647-967e-222932eeebbd';
  v_empresa uuid := 'fd42d2ef-3b3e-4fb7-9c99-cf167eec17cd';
  v_hash text := repeat('c',64);
  v_correo text;
  v_n integer;
BEGIN
  -- Se puede conocer el correo confirmado desde auth.users SOLO vía RPC interna;
  -- para la prueba SQL el correo de la cuenta de QA se pasa explícitamente.
  v_correo := current_setting('qa.correo_verificado');
  PERFORM set_config('request.jwt.claim.sub',v_dueno::text,true);
  PERFORM * FROM public.crear_invitacion_empresa(v_empresa,v_correo,'REVISOR',v_hash);

  SELECT count(*) INTO v_n FROM public.consultar_invitacion_empresa(v_hash);
  IF v_n<>0 THEN RAISE EXCEPTION 'QA_FAIL: dueño ve invitación ajena'; END IF;

  PERFORM set_config('request.jwt.claim.sub',v_invitado::text,true);
  SELECT count(*) INTO v_n FROM public.consultar_invitacion_empresa(v_hash);
  IF v_n<>1 THEN RAISE EXCEPTION 'QA_FAIL: destinatario no ve su invitación'; END IF;

  SELECT count(*) INTO v_n FROM public.consultar_invitacion_empresa(repeat('d',64));
  IF v_n<>0 THEN RAISE EXCEPTION 'QA_FAIL: token equivocado muestra datos'; END IF;

  PERFORM public.aceptar_invitacion_empresa(v_hash);
  SELECT count(*) INTO v_n FROM public.consultar_invitacion_empresa(v_hash);
  IF v_n<>0 THEN RAISE EXCEPTION 'QA_FAIL: invitación usada sigue visible'; END IF;
  RAISE NOTICE 'QA_PASS: solo destinatario puede previsualizar; tokens usados no reutilizables';
END $qa$;
ROLLBACK;
SELECT has_function_privilege('anon','public.consultar_invitacion_empresa(text)','EXECUTE') AS anon_no_ejecuta,
       has_function_privilege('authenticated','public.consultar_invitacion_empresa(text)','EXECUTE') AS auth_puede_ejecutar;
