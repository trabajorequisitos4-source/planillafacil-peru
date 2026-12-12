-- QA: pertenecer a empresa NO concede acceso al entorno demo del dueño.
-- La revisión de incidencias y la membresía empresarial siguen separadas.
BEGIN;
SELECT set_config('qa.mail',(SELECT lower(email) FROM auth.users
  WHERE id='dc689c8e-7237-4647-967e-222932eeebbd' AND email_confirmed_at IS NOT NULL),true);
SELECT set_config('qa.incident',(SELECT i.id_incidencia::text
  FROM public.demo_incidencias_asistencia i
  JOIN public.demo_incidencias_revisiones r USING(id_incidencia)
  WHERE i.id_demo='b86d2075-8031-46d3-a5de-f1a48c2f741b' AND r.estado='PENDIENTE'
  LIMIT 1),true);
SET LOCAL ROLE authenticated;
DO $qa$
DECLARE
  owner_id uuid := 'baaa950c-307f-462c-aea2-7746d905dfcb';
  invitee uuid := 'dc689c8e-7237-4647-967e-222932eeebbd';
  company_id uuid := 'fd42d2ef-3b3e-4fb7-9c99-cf167eec17cd';
  owner_demo uuid := 'b86d2075-8031-46d3-a5de-f1a48c2f741b';
  incident_id uuid := current_setting('qa.incident')::uuid;
  token text := repeat('1',64);
  n integer;
BEGIN
  PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
  PERFORM * FROM public.crear_invitacion_empresa(company_id,current_setting('qa.mail'),'REVISOR',token);
  PERFORM set_config('request.jwt.claim.sub',invitee::text,true);
  IF public.aceptar_invitacion_empresa(token) IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'QA_FAIL: empresa no quedó vinculada';
  END IF;
  SELECT count(*) INTO n FROM public.empresas WHERE id_empresa=company_id;
  IF n<>1 THEN RAISE EXCEPTION 'QA_FAIL: empresa asignada no visible'; END IF;
  SELECT count(*) INTO n FROM public.demo_incidencias_asistencia WHERE id_demo=owner_demo;
  IF n<>0 THEN RAISE EXCEPTION 'QA_FAIL: empresa concedió lectura de incidentes de otra demo'; END IF;
  SELECT count(*) INTO n FROM public.listar_revision_incidencias_demo('2026-11-01');
  IF n<>0 THEN RAISE EXCEPTION 'QA_FAIL: empresa concedió revisión demo antes de aceptar delegación'; END IF;
  BEGIN
    PERFORM public.revisar_incidencia_demo(incident_id,'APROBADA','');
    RAISE EXCEPTION 'QA_FAIL: cuenta empresarial aprobó sin invitación de revisión aceptada';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'QA_FAIL:%' THEN RAISE; END IF;
    IF SQLERRM NOT LIKE 'No autorizado para revisar%' THEN
      RAISE EXCEPTION 'QA_FAIL: rechazo inesperado: %',SQLERRM;
    END IF;
  END;
  PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
  IF public.retirar_miembro_empresa(company_id,invitee) IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'QA_FAIL: el dueño no pudo retirar al invitado';
  END IF;
  PERFORM set_config('request.jwt.claim.sub',invitee::text,true);
  SELECT count(*) INTO n FROM public.empresas WHERE id_empresa=company_id;
  IF n<>0 THEN RAISE EXCEPTION 'QA_FAIL: acceso empresarial continuó tras retirada'; END IF;
  RAISE NOTICE 'QA_PASS: empresa vinculada y luego retirada; sin acceso a demo ni aprobaciones';
END $qa$;
ROLLBACK;
