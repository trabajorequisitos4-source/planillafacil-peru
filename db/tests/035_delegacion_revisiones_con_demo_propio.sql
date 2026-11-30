-- QA reversible para revisión delegada.
-- Escenario: propietario A registra incidencias; revisor C también tiene su propia demo.
-- No modifica estados ni invitaciones persistentemente (ROLLBACK).
BEGIN;
SELECT set_config('qa.id_incidencia',
  (SELECT i.id_incidencia::text
   FROM public.demo_incidencias_asistencia i
   JOIN public.demo_incidencias_revisiones r
     ON r.id_incidencia=i.id_incidencia AND r.id_demo=i.id_demo
   WHERE i.id_demo='b86d2075-8031-46d3-a5de-f1a48c2f741b'
     AND r.estado='PENDIENTE'
   LIMIT 1),true);
SET LOCAL ROLE authenticated;
DO $test$
DECLARE
  propietario uuid := 'd2850bba-0f83-4e32-a295-4ca6bdae9c13';
  revisor uuid := 'dc689c8e-7237-4647-967e-222932eeebbd';
  entorno uuid := 'b86d2075-8031-46d3-a5de-f1a48c2f741b';
  incidente uuid := current_setting('qa.id_incidencia')::uuid;
  n integer;
  revisables integer;
  ok boolean;
BEGIN
  -- Sin aceptación no hay acceso al entorno de otro usuario.
  PERFORM set_config('request.jwt.claim.sub',revisor::text,true);
  SELECT count(*) INTO n
    FROM public.listar_revision_incidencias_demo('2026-11-01');
  IF n<>0 THEN RAISE EXCEPTION 'QA_FAIL: acceso antes de aceptar invitación'; END IF;

  BEGIN
    PERFORM public.revisar_incidencia_demo(incidente,'APROBADA','');
    RAISE EXCEPTION 'QA_FAIL: aprobación previa a la aceptación';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'QA_FAIL:%' THEN RAISE; END IF;
    IF SQLERRM NOT LIKE 'No autorizado para revisar%' THEN RAISE; END IF;
  END;

  SELECT public.responder_invitacion_revision_demo(entorno,true) INTO ok;
  IF ok IS DISTINCT FROM true THEN RAISE EXCEPTION 'QA_FAIL: no aceptó la invitación'; END IF;

  SELECT count(*),count(*) FILTER (WHERE puede_revisar AND estado='PENDIENTE')
    INTO n,revisables
  FROM public.listar_revision_incidencias_demo('2026-11-01');
  IF n<>9 OR revisables<>7 THEN
    RAISE EXCEPTION 'QA_FAIL: revisor esperaba 9 casos / 7 revisables, recibió % / %',n,revisables;
  END IF;

  SELECT public.revisar_incidencia_demo(incidente,'APROBADA','') INTO ok;
  IF ok IS DISTINCT FROM true THEN RAISE EXCEPTION 'QA_FAIL: aprobación delegada autorizada falló'; END IF;

  -- El propietario ve los registros pero nunca puede aprobarlos.
  PERFORM set_config('request.jwt.claim.sub',propietario::text,true);
  SELECT count(*),count(*) FILTER (WHERE puede_revisar)
    INTO n,revisables
  FROM public.listar_revision_incidencias_demo('2026-11-01');
  IF n<>9 OR revisables<>0 THEN RAISE EXCEPTION 'QA_FAIL: acceso de propietario inseguro'; END IF;

  RAISE NOTICE 'QA_PASS: aceptar y aprobar solo desde revisor; propietario sin autoaprobación';
END $test$;
ROLLBACK;
-- La invitación permanece sin aceptar y los 7 expedientes siguen pendientes.
