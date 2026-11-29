-- Regresión reversible de estados mensuales de asistencia.
BEGIN;
SELECT set_config('request.jwt.claim.sub',
 (SELECT id_usuario::text FROM public.entornos_demo LIMIT 1),true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE
 v_estado text;
 v_eventos integer;
BEGIN
 v_estado:=public.cambiar_estado_asistencia_demo('2026-11-01','BORRADOR');
 IF v_estado<>'BORRADOR' THEN RAISE EXCEPTION 'Fallo: no creó borrador'; END IF;
 v_estado:=public.cambiar_estado_asistencia_demo('2026-11-01','EN_REVISION');
 IF v_estado<>'EN_REVISION' THEN RAISE EXCEPTION 'Fallo: no pasó a revisión'; END IF;
 BEGIN
   PERFORM public.cambiar_estado_asistencia_demo('2026-11-01','CERRADO');
   RAISE EXCEPTION 'Fallo: cerró periodo antes de fin de mes';
 EXCEPTION WHEN OTHERS THEN
   IF SQLERRM LIKE 'Fallo:%' THEN RAISE; END IF;
   IF SQLERRM NOT LIKE '%aún no ha terminado%' THEN RAISE; END IF;
 END;
 SELECT count(*) INTO v_eventos
 FROM public.demo_periodos_asistencia_auditoria
 WHERE periodo='2026-11-01';
 IF v_eventos<>2 THEN RAISE EXCEPTION 'Fallo: faltan auditorías'; END IF;
END $$;
RESET ROLE;
ROLLBACK;
SELECT 'OK: borrador, revisión, cierre anticipado bloqueado' AS prueba;
