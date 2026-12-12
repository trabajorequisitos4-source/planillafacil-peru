BEGIN;
SELECT set_config('qa.owner',(SELECT id_usuario::text FROM public.entornos_demo LIMIT 1),true);
SELECT set_config('qa.reviewer',(SELECT id::text FROM auth.users WHERE lower(email)='josefh.patri@gmail.com'),true);
SELECT set_config('qa.worker',(SELECT id_trabajador::text FROM public.demo_trabajadores
 WHERE nombres='CARLOS' AND apellidos='RAMIREZ'),true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE w uuid:=current_setting('qa.worker')::uuid;v_id bigint;v_demo uuid;
BEGIN
 PERFORM set_config('request.jwt.claim.sub',current_setting('qa.owner'),true);
 PERFORM public.configurar_perfil_laboral_demo(w,'GENERAL_728',8,false,false,'QA transacción reversible');
 PERFORM public.configurar_perfil_laboral_demo(w,'PEQUENA_REMYPE',8,false,true,'QA cambio reversible');
 SELECT count(*) INTO v_id FROM public.demo_perfiles_regimen_auditoria WHERE id_trabajador=w;
 IF v_id<>2 THEN RAISE EXCEPTION 'QA_FAIL: 2 eventos esperados, %',v_id; END IF;
 IF EXISTS(SELECT 1 FROM public.demo_perfiles_regimen_laboral WHERE id_trabajador=w AND regimen_verificado) THEN
  RAISE EXCEPTION 'QA_FAIL: perfil autoaprobado'; END IF;
 PERFORM set_config('request.jwt.claim.sub',current_setting('qa.reviewer'),true);
 IF EXISTS(SELECT 1 FROM public.demo_perfiles_regimen_auditoria WHERE id_trabajador=w) THEN
  RAISE EXCEPTION 'QA_FAIL: usuario ajeno lee la auditoría'; END IF;
END $$;
RESET ROLE;
DO $$
BEGIN
 BEGIN
  UPDATE public.demo_perfiles_regimen_auditoria
  SET evento='ACTUALIZADO';
  RAISE EXCEPTION 'QA_FAIL: permite reescribir auditoría';
 EXCEPTION WHEN OTHERS THEN
  IF SQLERRM LIKE 'QA_FAIL:%' THEN RAISE; END IF;
  IF SQLERRM NOT LIKE '%inmutable%' THEN RAISE; END IF;
 END;
END $$;
ROLLBACK;
SELECT (SELECT count(*) FROM public.demo_perfiles_regimen_laboral) perfiles,
(SELECT count(*) FROM public.demo_perfiles_regimen_auditoria) historial,
(SELECT count(*) FROM public.demo_planillas) planillas;