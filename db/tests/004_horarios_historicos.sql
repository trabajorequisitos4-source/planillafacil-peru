-- Prueba transaccional: una modificación futura de horario NO cambia el mes histórico.
-- Los cambios simulados se revierten; no ejecutar sobre datos reales.
BEGIN;
SELECT set_config('request.jwt.claim.sub',
 (SELECT id_usuario::text FROM public.entornos_demo LIMIT 1),true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE
 w uuid;
 noviembre numeric;
 diciembre_antes numeric;
 diciembre_despues numeric;
 versiones integer;
BEGIN
 SELECT id_trabajador INTO STRICT w
 FROM public.demo_trabajadores
 WHERE nombres='CARLOS' AND apellidos='RAMIREZ';
 SELECT horas_programadas INTO STRICT noviembre
 FROM public.resumen_asistencia_demo('2026-11-01')
 WHERE id_trabajador=w;
 SELECT horas_programadas INTO STRICT diciembre_antes
 FROM public.resumen_asistencia_demo('2026-12-01')
 WHERE id_trabajador=w;

 PERFORM public.programar_horario_demo(w,1,'2026-12-01',true,'09:00','16:00',60);

 IF (SELECT horas_programadas FROM public.resumen_asistencia_demo('2026-11-01')
     WHERE id_trabajador=w) <> noviembre THEN
  RAISE EXCEPTION 'Fallo: diciembre altero noviembre';
 END IF;
 SELECT horas_programadas INTO STRICT diciembre_despues
 FROM public.resumen_asistencia_demo('2026-12-01')
 WHERE id_trabajador=w;
 IF diciembre_despues >= diciembre_antes THEN
  RAISE EXCEPTION 'Fallo: diciembre no cambio';
 END IF;
 SELECT count(*) INTO versiones FROM public.demo_horarios_vigencias
 WHERE id_trabajador=w AND dia_semana=1;
 IF versiones<>2 THEN
  RAISE EXCEPTION 'Fallo: versiones %',versiones;
 END IF;

 BEGIN
  PERFORM public.programar_horario_demo(w,1,'2026-11-15',true,'08:00','17:00',60);
  RAISE EXCEPTION 'Fallo: se permitio editar el pasado';
 EXCEPTION WHEN OTHERS THEN
  IF SQLERRM LIKE 'Fallo:%' THEN RAISE; END IF;
  IF SQLERRM NOT LIKE '%vigencia invalida%' THEN RAISE; END IF;
 END;
END $$;
RESET ROLE;
ROLLBACK;
SELECT 'OK: versionado, historico, rechazo retroactivo' AS resultado;
