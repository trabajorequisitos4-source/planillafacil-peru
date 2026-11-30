-- QA transaccional: solo el propietario puede ver o retirar colaboradores.
-- Las pruebas crean una membresía temporal y ROLLBACK la elimina completamente.
BEGIN;
SELECT set_config('qa.destinatario_confirmado',
  (SELECT lower(email) FROM auth.users
   WHERE id='dc689c8e-7237-4647-967e-222932eeebbd'
     AND email_confirmed_at IS NOT NULL),true);
SET LOCAL ROLE authenticated;
DO $qa$
DECLARE
  empresa_a uuid := 'fd42d2ef-3b3e-4fb7-9c99-cf167eec17cd';
  dueno_a uuid := 'baaa950c-307f-462c-aea2-7746d905dfcb';
  dueno_b uuid := '423e91af-410a-4270-bd88-9accfbfde645';
  invitado uuid := 'dc689c8e-7237-4647-967e-222932eeebbd';
  token text := repeat('6',64);
  n integer;
BEGIN
  -- El dueño de B no puede administrar la empresa A.
  PERFORM set_config('request.jwt.claim.sub',dueno_b::text,true);
  BEGIN
    PERFORM * FROM public.listar_miembros_empresa(empresa_a);
    RAISE EXCEPTION 'QA_FAIL: B lista los miembros de A';
  EXCEPTION WHEN SQLSTATE '42501' THEN NULL;
  END;
  BEGIN
    PERFORM public.retirar_miembro_empresa(empresa_a,invitado);
    RAISE EXCEPTION 'QA_FAIL: B retira miembros de A';
  EXCEPTION WHEN SQLSTATE '42501' THEN NULL;
  END;

  -- El dueño de A invita; la cuenta con email confirmado acepta.
  PERFORM set_config('request.jwt.claim.sub',dueno_a::text,true);
  PERFORM * FROM public.crear_invitacion_empresa(
    empresa_a,current_setting('qa.destinatario_confirmado'),'REVISOR',token);
  PERFORM set_config('request.jwt.claim.sub',invitado::text,true);
  IF public.aceptar_invitacion_empresa(token) IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'QA_FAIL: invitado no pudo aceptar';
  END IF;
  BEGIN
    PERFORM * FROM public.listar_miembros_empresa(empresa_a);
    RAISE EXCEPTION 'QA_FAIL: revisor puede listar todos los miembros';
  EXCEPTION WHEN SQLSTATE '42501' THEN NULL;
  END;
  BEGIN
    PERFORM public.retirar_miembro_empresa(empresa_a,dueno_a);
    RAISE EXCEPTION 'QA_FAIL: revisor puede retirar al propietario';
  EXCEPTION WHEN SQLSTATE '42501' THEN NULL;
  END;

  PERFORM set_config('request.jwt.claim.sub',dueno_a::text,true);
  SELECT count(*) INTO n FROM public.listar_miembros_empresa(empresa_a);
  IF n<>2 THEN RAISE EXCEPTION 'QA_FAIL: se esperaban 2 miembros, recibidos %',n; END IF;

  BEGIN
    PERFORM public.retirar_miembro_empresa(empresa_a,dueno_a);
    RAISE EXCEPTION 'QA_FAIL: el propietario puede retirarse solo';
  EXCEPTION WHEN SQLSTATE '42501' THEN NULL;
  END;

  IF public.retirar_miembro_empresa(empresa_a,invitado) IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'QA_FAIL: el dueño no pudo retirar al colaborador';
  END IF;
  SELECT count(*) INTO n FROM public.listar_miembros_empresa(empresa_a);
  IF n<>1 THEN RAISE EXCEPTION 'QA_FAIL: retirada no surtió efecto, quedan %',n; END IF;

  PERFORM set_config('request.jwt.claim.sub',invitado::text,true);
  SELECT count(*) INTO n FROM public.empresas WHERE id_empresa=empresa_a;
  IF n<>0 THEN RAISE EXCEPTION 'QA_FAIL: miembro retirado sigue viendo la empresa'; END IF;

  RAISE NOTICE 'QA_PASS: dueño A lista, retira y audita; B y revisor sin permisos; RLS actualiza';
END $qa$;
RESET ROLE;
DO $audit$
DECLARE n integer;
BEGIN
  SELECT count(*) INTO n FROM app_private.auditoria_membresias_empresa
  WHERE id_empresa='fd42d2ef-3b3e-4fb7-9c99-cf167eec17cd'
    AND id_usuario_afectado='dc689c8e-7237-4647-967e-222932eeebbd'
    AND ejecutado_por='baaa950c-307f-462c-aea2-7746d905dfcb'
    AND accion='RETIRAR';
  IF n<>1 THEN RAISE EXCEPTION 'QA_FAIL: retirada sin auditoría'; END IF;
  RAISE NOTICE 'QA_PASS: auditoría privada comprobada con rol autorizado';
END $audit$;
ROLLBACK;
SELECT (SELECT count(*) FROM app_private.auditoria_membresias_empresa) AS auditorias_persistidas,
       (SELECT count(*) FROM app_private.invitaciones_empresa) AS invitaciones_persistidas,
       (SELECT count(*) FROM public.empresa_usuarios) AS membresias_originales,
       has_function_privilege('anon','public.retirar_miembro_empresa(uuid,uuid)','EXECUTE') AS anon_sin_ejecucion;
