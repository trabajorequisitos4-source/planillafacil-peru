-- QA reversible: tras aceptar con correo confirmado,
-- RLS permite ver SOLO la empresa invitante, nunca otras empresas.
BEGIN;
SELECT set_config('qa.correo',
  (SELECT lower(email) FROM auth.users
   WHERE id='dc689c8e-7237-4647-967e-222932eeebbd'
     AND email_confirmed_at IS NOT NULL),true);
SET LOCAL ROLE authenticated;
DO $qa$
DECLARE
  empresa_a uuid := 'fd42d2ef-3b3e-4fb7-9c99-cf167eec17cd';
  empresa_b uuid := '527f74a8-a0ce-4689-b0c7-404435fad350';
  propietario uuid := 'baaa950c-307f-462c-aea2-7746d905dfcb';
  invitado uuid := 'dc689c8e-7237-4647-967e-222932eeebbd';
  token_hash text := repeat('f',64);
  n integer;
BEGIN
  PERFORM set_config('request.jwt.claim.sub',propietario::text,true);
  PERFORM * FROM public.crear_invitacion_empresa(
    empresa_a,current_setting('qa.correo'),'REVISOR',token_hash);
  PERFORM set_config('request.jwt.claim.sub',invitado::text,true);
  PERFORM public.aceptar_invitacion_empresa(token_hash);

  SELECT count(*) INTO n FROM public.empresas WHERE id_empresa=empresa_a;
  IF n<>1 THEN RAISE EXCEPTION 'QA_FAIL: no puede ver su nueva empresa'; END IF;
  SELECT count(*) INTO n FROM public.empresas WHERE id_empresa=empresa_b;
  IF n<>0 THEN RAISE EXCEPTION 'QA_FAIL: puede ver una empresa ajena'; END IF;
  SELECT count(*) INTO n FROM public.empresa_usuarios
  WHERE id_empresa=empresa_a AND id_usuario=invitado;
  IF n<>1 THEN RAISE EXCEPTION 'QA_FAIL: falta membresía propia'; END IF;
  SELECT count(*) INTO n FROM public.empresa_usuarios
  WHERE id_empresa=empresa_a AND id_usuario=propietario;
  IF n<>0 THEN RAISE EXCEPTION 'QA_FAIL: ve membresía de otra persona'; END IF;
  IF public.puede_operar_empresa(empresa_a) THEN
    RAISE EXCEPTION 'QA_FAIL: revisor accede a nómina real';
  END IF;
  BEGIN
    PERFORM * FROM public.crear_invitacion_empresa(
      empresa_a,'colaborador.qa@example.org','RRHH',repeat('e',64));
    RAISE EXCEPTION 'QA_FAIL: revisor puede invitar';
  EXCEPTION WHEN SQLSTATE '42501' THEN NULL;
  END;
  RAISE NOTICE 'QA_PASS: solo empresa propia visible; revisor sin permisos de invitar o pagar';
END $qa$;
ROLLBACK;
