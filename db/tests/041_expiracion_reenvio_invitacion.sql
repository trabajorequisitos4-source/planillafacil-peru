-- QA: enlace vencido NO acepta usuarios y se puede reenviar un token nuevo.
-- Ajuste artificial de fechas SOLO dentro de una transacción con ROLLBACK.
BEGIN;
SELECT set_config('qa.mail',(SELECT lower(email) FROM auth.users
  WHERE id='dc689c8e-7237-4647-967e-222932eeebbd' AND email_confirmed_at IS NOT NULL),true);
SET LOCAL ROLE authenticated;
DO $create$
DECLARE n integer;
BEGIN
  PERFORM set_config('request.jwt.claim.sub','baaa950c-307f-462c-aea2-7746d905dfcb',true);
  SELECT count(*) INTO n FROM public.crear_invitacion_empresa(
    'fd42d2ef-3b3e-4fb7-9c99-cf167eec17cd',
    current_setting('qa.mail'),'REVISOR',repeat('2',64));
  IF n<>1 THEN RAISE EXCEPTION 'QA_FAIL: invitación de prueba no creada'; END IF;
END $create$;

RESET ROLE;
UPDATE app_private.invitaciones_empresa
SET creado_en=now()-interval '9 days',
    vence_en=now()-interval '2 days'
WHERE token_hash=repeat('2',64) AND estado='PENDIENTE';

SET LOCAL ROLE authenticated;
DO $verify$
DECLARE n integer;
BEGIN
  PERFORM set_config('request.jwt.claim.sub','dc689c8e-7237-4647-967e-222932eeebbd',true);
  SELECT count(*) INTO n FROM public.consultar_invitacion_empresa(repeat('2',64));
  IF n<>0 THEN RAISE EXCEPTION 'QA_FAIL: consulta permitió token caducado'; END IF;
  BEGIN
    PERFORM public.aceptar_invitacion_empresa(repeat('2',64));
    RAISE EXCEPTION 'QA_FAIL: invitación caducada aceptada';
  EXCEPTION WHEN SQLSTATE '42501' THEN NULL;
  END;
  PERFORM set_config('request.jwt.claim.sub','baaa950c-307f-462c-aea2-7746d905dfcb',true);
  SELECT count(*) INTO n FROM public.crear_invitacion_empresa(
    'fd42d2ef-3b3e-4fb7-9c99-cf167eec17cd',
    current_setting('qa.mail'),'REVISOR',repeat('3',64));
  IF n<>1 THEN RAISE EXCEPTION 'QA_FAIL: no permitió nueva invitación tras caducidad'; END IF;
  SELECT count(*) INTO n FROM public.listar_invitaciones_empresa(
    'fd42d2ef-3b3e-4fb7-9c99-cf167eec17cd')
  WHERE estado='EXPIRADA';
  IF n<>1 THEN RAISE EXCEPTION 'QA_FAIL: la invitación antigua no figura expirada'; END IF;
  RAISE NOTICE 'QA_PASS: enlace vencido rechazado, reenvío nuevo permitido';
END $verify$;
ROLLBACK;
