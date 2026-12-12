-- QA reversible: invitación empresarial con aceptación ligada al correo confirmado.
-- No se envían correos, no se conservan invitaciones ni membresías de prueba.
BEGIN;
SELECT set_config('qa.dest_mail',
 (SELECT lower(email) FROM auth.users
  WHERE id='dc689c8e-7237-4647-967e-222932eeebbd'
    AND email_confirmed_at IS NOT NULL),true);
SET LOCAL ROLE authenticated;
DO $qa$
DECLARE
  v_empresa_a uuid := 'fd42d2ef-3b3e-4fb7-9c99-cf167eec17cd';
  v_empresa_b uuid := '527f74a8-a0ce-4689-b0c7-404435fad350';
  v_dueno_a uuid := 'baaa950c-307f-462c-aea2-7746d905dfcb';
  v_dueno_b uuid := '423e91af-410a-4270-bd88-9accfbfde645';
  v_destino uuid := 'dc689c8e-7237-4647-967e-222932eeebbd';
  v_correo text := current_setting('qa.dest_mail');
  v_inv uuid;
  v_inv2 uuid;
  v_hash text := repeat('a',64);
  v_hash2 text := repeat('b',64);
  v_n integer;
  v_ok boolean;
BEGIN

  -- Un usuario con empresa propia NO puede invitar en una empresa ajena.
  PERFORM set_config('request.jwt.claim.sub',v_dueno_b::text,true);
  BEGIN
    PERFORM * FROM public.crear_invitacion_empresa(v_empresa_a,v_correo,'REVISOR',v_hash);
    RAISE EXCEPTION 'QA_FAIL: dueño B invitó en empresa A';
  EXCEPTION WHEN SQLSTATE '42501' THEN NULL;
  END;

  PERFORM set_config('request.jwt.claim.sub',v_dueno_a::text,true);
  SELECT id_invitacion INTO STRICT v_inv
    FROM public.crear_invitacion_empresa(v_empresa_a,v_correo,'REVISOR',v_hash);

  -- No se permite crear un segundo enlace activo al mismo correo.
  BEGIN
    PERFORM * FROM public.crear_invitacion_empresa(v_empresa_a,v_correo,'REVISOR',v_hash2);
    RAISE EXCEPTION 'QA_FAIL: invitación duplicada permitida';
  EXCEPTION WHEN SQLSTATE '23505' THEN NULL;
  END;
  -- Solo roles explícitos; no se transfiere propiedad.
  BEGIN
    PERFORM * FROM public.crear_invitacion_empresa(v_empresa_a,'alguien@example.org','DUENO',v_hash2);
    RAISE EXCEPTION 'QA_FAIL: escaló a dueño';
  EXCEPTION WHEN SQLSTATE '22023' THEN NULL;
  END;

  -- La cuenta equivocada no puede aceptar aunque conozca el token.
  PERFORM set_config('request.jwt.claim.sub',v_dueno_b::text,true);
  BEGIN
    PERFORM public.aceptar_invitacion_empresa(v_hash);
    RAISE EXCEPTION 'QA_FAIL: otra cuenta aceptó';
  EXCEPTION WHEN SQLSTATE '42501' THEN NULL;
  END;

  PERFORM set_config('request.jwt.claim.sub',v_destino::text,true);
  SELECT public.aceptar_invitacion_empresa(v_hash) INTO v_ok;
  IF v_ok IS DISTINCT FROM true THEN RAISE EXCEPTION 'QA_FAIL: aceptación válida falló'; END IF;

  SELECT count(*) INTO v_n FROM public.empresa_usuarios
  WHERE id_empresa=v_empresa_a AND id_usuario=v_destino;
  IF v_n<>1 THEN RAISE EXCEPTION 'QA_FAIL: no creó membresía exacta'; END IF;

  -- La empresa sigue pendiente: aceptación NO habilita operación real.
  IF public.puede_operar_empresa(v_empresa_a) THEN
    RAISE EXCEPTION 'QA_FAIL: empresa sin verificar permite operar';
  END IF;

  -- Token de un solo uso.
  BEGIN
    PERFORM public.aceptar_invitacion_empresa(v_hash);
    RAISE EXCEPTION 'QA_FAIL: token usado dos veces';
  EXCEPTION WHEN SQLSTATE '42501' THEN NULL;
  END;

  PERFORM set_config('request.jwt.claim.sub',v_dueno_a::text,true);
  SELECT count(*) INTO v_n FROM public.listar_invitaciones_empresa(v_empresa_a)
  WHERE id_invitacion=v_inv AND estado='ACEPTADA';
  IF v_n<>1 THEN RAISE EXCEPTION 'QA_FAIL: invitación aceptada sin historial'; END IF;

  -- Revocación anula el token antes de aceptarlo.
  SELECT id_invitacion INTO STRICT v_inv2
  FROM public.crear_invitacion_empresa(v_empresa_a,'otra.qa@example.org','REVISOR',v_hash2);
  SELECT public.revocar_invitacion_empresa(v_inv2) INTO v_ok;
  IF v_ok IS DISTINCT FROM true THEN RAISE EXCEPTION 'QA_FAIL: no revocó'; END IF;
  PERFORM set_config('request.jwt.claim.sub',v_destino::text,true);
  BEGIN
    PERFORM public.aceptar_invitacion_empresa(v_hash2);
    RAISE EXCEPTION 'QA_FAIL: token revocado aceptado';
  EXCEPTION WHEN SQLSTATE '42501' THEN NULL;
  END;
  RAISE NOTICE 'QA_PASS: propietario, rol, correo confirmado, aceptación, un solo uso, revocación, empresa pendiente';
END $qa$;
ROLLBACK;
SELECT (SELECT count(*) FROM app_private.invitaciones_empresa) AS invitaciones_persistidas,
       (SELECT count(*) FROM public.empresa_usuarios) AS miembros_originales;
