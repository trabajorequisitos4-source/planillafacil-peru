-- QA reversible sobre sustentos privados. NO sube archivos binarios.
BEGIN;
DO $$
DECLARE v_owner uuid; v_revisor uuid; v_demo uuid; v_inc uuid;
BEGIN
 SELECT d.id_usuario,d.id_demo INTO STRICT v_owner,v_demo
 FROM public.entornos_demo d LIMIT 1;
 SELECT u.id INTO STRICT v_revisor FROM auth.users u
 WHERE lower(u.email)='josefh.patri@gmail.com';
 SELECT i.id_incidencia INTO STRICT v_inc
 FROM public.demo_incidencias_asistencia i
 JOIN public.demo_incidencias_revisiones r ON r.id_incidencia=i.id_incidencia
 WHERE i.id_demo=v_demo AND r.estado='PENDIENTE' LIMIT 1;

 PERFORM set_config('request.jwt.claim.sub',v_owner::text,true);
 IF NOT public.puede_leer_sustento_incidencia(v_inc) THEN
  RAISE EXCEPTION 'QA_FAIL: propietario sin lectura';
 END IF;
 BEGIN
  PERFORM public.registrar_sustento_incidencia_demo(
   v_inc,v_demo::text||'/'||v_inc::text||'/no-existe.pdf',
   'no-existe.pdf','application/pdf',100,'Prueba');
  RAISE EXCEPTION 'QA_FAIL: permitió documento inexistente';
 EXCEPTION WHEN OTHERS THEN
  IF SQLERRM LIKE 'QA_FAIL:%' THEN RAISE; END IF;
  IF SQLERRM NOT LIKE '%todavía no existe%' THEN RAISE; END IF;
 END;

 PERFORM set_config('request.jwt.claim.sub',v_revisor::text,true);
 IF public.puede_leer_sustento_incidencia(v_inc) THEN
  RAISE EXCEPTION 'QA_FAIL: revisor sin permiso pudo leer';
 END IF;
 PERFORM set_config('request.jwt.claim.sub',v_owner::text,true);
 PERFORM public.designar_revisor_incidencias_demo('josefh.patri@gmail.com',true);
 PERFORM set_config('request.jwt.claim.sub',v_revisor::text,true);
 IF public.puede_leer_sustento_incidencia(v_inc) THEN
  RAISE EXCEPTION 'QA_FAIL: pudo leer antes de aceptar';
 END IF;
 PERFORM public.responder_invitacion_revision_demo(v_demo,true);
 IF NOT public.puede_leer_sustento_incidencia(v_inc) THEN
  RAISE EXCEPTION 'QA_FAIL: permiso aceptado no dio lectura';
 END IF;
 PERFORM set_config('request.jwt.claim.sub',v_owner::text,true);
 PERFORM public.designar_revisor_incidencias_demo('josefh.patri@gmail.com',false);
 PERFORM set_config('request.jwt.claim.sub',v_revisor::text,true);
 IF public.puede_leer_sustento_incidencia(v_inc) THEN
  RAISE EXCEPTION 'QA_FAIL: sigue leyendo tras revocación';
 END IF;
END $$;
ROLLBACK;
SELECT has_table_privilege('authenticated','public.demo_sustentos_incidencias','INSERT') AS cliente_escribe_metadata,
 has_function_privilege('anon','public.registrar_sustento_incidencia_demo(uuid,text,text,text,bigint,text)','EXECUTE') AS anon_registra,
 (SELECT COUNT(*) FROM public.demo_sustentos_incidencias) AS archivos_registrados;
