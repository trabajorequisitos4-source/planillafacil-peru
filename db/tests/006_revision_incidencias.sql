-- Verificación reversible del proceso de revisión de incidencias.
BEGIN;
SELECT set_config('request.jwt.claim.sub',
 (SELECT id_usuario::text FROM public.entornos_demo LIMIT 1),true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE v_id uuid; v_estado text; v_eventos integer;
BEGIN
 SELECT id_incidencia INTO STRICT v_id
 FROM public.demo_incidencias_asistencia WHERE tipo='INASISTENCIA' LIMIT 1;

 PERFORM public.revisar_incidencia_demo(v_id,'OBSERVADA',
 'Documento pendiente: prueba, no es aprobación definitiva');
 SELECT estado INTO STRICT v_estado
 FROM public.demo_incidencias_revisiones WHERE id_incidencia=v_id;
 IF v_estado<>'OBSERVADA' THEN
  RAISE EXCEPTION 'No se guardó el estado revisado';
 END IF;
 SELECT count(*) INTO v_eventos FROM public.demo_incidencias_revisiones_auditoria
 WHERE id_incidencia=v_id;
 IF v_eventos<>1 THEN RAISE EXCEPTION 'Faltan eventos de auditoría'; END IF;

 BEGIN
  PERFORM public.revisar_incidencia_demo(v_id,'APROBADA','');
  RAISE EXCEPTION 'FALLÓ: se autorizó una segunda decisión';
 EXCEPTION WHEN OTHERS THEN
  IF SQLERRM LIKE 'FALLÓ:%' THEN RAISE; END IF;
  IF SQLERRM NOT LIKE '%ya revisada%' THEN RAISE; END IF;
 END;
 BEGIN
  PERFORM public.revisar_incidencia_demo(v_id,'RECHAZADA','');
  RAISE EXCEPTION 'FALLÓ: se permitió rechazar sin razón';
 EXCEPTION WHEN OTHERS THEN
  IF SQLERRM LIKE 'FALLÓ:%' THEN RAISE; END IF;
  IF SQLERRM NOT LIKE '%inválidos%' THEN RAISE; END IF;
 END;
END $$;
RESET ROLE;
ROLLBACK;
SELECT count(*) FILTER(WHERE estado='PENDIENTE') AS pendientes,
count(*) FILTER(WHERE estado<>'PENDIENTE') AS decididas
FROM public.demo_incidencias_revisiones;
