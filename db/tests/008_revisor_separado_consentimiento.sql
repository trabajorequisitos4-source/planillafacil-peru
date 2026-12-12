-- QA reversible: separación registrador/revisor, consentimiento y revocación.
-- Usa únicamente datos ficticios ya cargados; no persiste decisiones.
BEGIN;
DO $$
DECLARE v_owner uuid;v_revisor uuid;v_demo uuid;v_inc uuid;v_total integer;
BEGIN
 SELECT d.id_usuario,d.id_demo INTO STRICT v_owner,v_demo
 FROM public.entornos_demo d LIMIT 1;
 SELECT u.id INTO STRICT v_revisor FROM auth.users u
 WHERE lower(u.email)='josefh.patri@gmail.com';
 SELECT i.id_incidencia INTO STRICT v_inc
 FROM public.demo_incidencias_asistencia i
 JOIN public.demo_incidencias_revisiones r ON r.id_incidencia=i.id_incidencia
 WHERE r.estado='PENDIENTE' LIMIT 1;
 PERFORM set_config('request.jwt.claim.sub',v_owner::text,true);
 BEGIN
  PERFORM public.revisar_incidencia_demo(v_inc,'APROBADA','');
  RAISE EXCEPTION 'QA_ERROR: dueño pudo autorrevisar';
 EXCEPTION WHEN OTHERS THEN
  IF SQLERRM LIKE 'QA_ERROR:%' THEN RAISE; END IF;
  IF SQLERRM NOT LIKE '%No autorizado%' THEN RAISE; END IF;
 END;
 PERFORM public.designar_revisor_incidencias_demo('josefh.patri@gmail.com',true);
 PERFORM set_config('request.jwt.claim.sub',v_revisor::text,true);
 BEGIN
  PERFORM 1 FROM public.listar_revision_incidencias_demo('2026-11-01');
  RAISE EXCEPTION 'QA_ERROR: permiso sin consentimiento';
 EXCEPTION WHEN OTHERS THEN
  IF SQLERRM LIKE 'QA_ERROR:%' THEN RAISE; END IF;
  IF SQLERRM NOT LIKE '%Sin permisos%' THEN RAISE; END IF;
 END;
 PERFORM public.responder_invitacion_revision_demo(v_demo,true);
 SELECT count(*) INTO v_total
 FROM public.listar_revision_incidencias_demo('2026-11-01') WHERE puede_revisar;
 IF v_total<1 THEN RAISE EXCEPTION 'QA_ERROR: cola vacía tras aceptar'; END IF;
 PERFORM public.revisar_incidencia_demo(v_inc,'OBSERVADA','QA: revisión independiente');
 BEGIN
  PERFORM public.revisar_incidencia_demo(v_inc,'APROBADA','');
  RAISE EXCEPTION 'QA_ERROR: doble revisión permitida';
 EXCEPTION WHEN OTHERS THEN
  IF SQLERRM LIKE 'QA_ERROR:%' THEN RAISE; END IF;
  IF SQLERRM NOT LIKE '%ya revisada%' THEN RAISE; END IF;
 END;
 PERFORM set_config('request.jwt.claim.sub',v_owner::text,true);
 PERFORM public.designar_revisor_incidencias_demo('josefh.patri@gmail.com',false);
 PERFORM set_config('request.jwt.claim.sub',v_revisor::text,true);
 BEGIN
  PERFORM 1 FROM public.listar_revision_incidencias_demo('2026-11-01');
  RAISE EXCEPTION 'QA_ERROR: revocación no funcionó';
 EXCEPTION WHEN OTHERS THEN
  IF SQLERRM LIKE 'QA_ERROR:%' THEN RAISE; END IF;
  IF SQLERRM NOT LIKE '%Sin permisos%' THEN RAISE; END IF;
 END;
END $$;
ROLLBACK;
SELECT 'OK: invitación, consentimiento, revisión independiente y revocación' AS prueba;
