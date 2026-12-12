-- Prueba de regresión de calendario y vigencias.
BEGIN;
SELECT set_config('request.jwt.claim.sub',(SELECT id_usuario::text FROM public.entornos_demo LIMIT 1),true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE
 r record;
 w uuid;
 nov_horas numeric;
 dic_antes numeric;
 dic_despues numeric;
BEGIN
 SELECT count(*) total,
  count(*) FILTER(WHERE estado_visual='REGISTRADO') registrados,
  count(*) FILTER(WHERE estado_visual='PENDIENTE') pendientes,
  count(*) FILTER(WHERE estado_visual='SIN_JORNADA') sin_jornada,
  count(*) FILTER(WHERE incidencia='TARDANZA') tardanzas
 INTO r FROM public.calendario_asistencia_demo('2026-11-01');
 IF r.total<>180 OR r.registrados<>9 OR r.pendientes<>117
    OR r.sin_jornada<>54 OR r.tardanzas<>2 THEN
   RAISE EXCEPTION 'Calendario de noviembre no coincide: %',row_to_json(r);
 END IF;
 SELECT id_trabajador INTO STRICT w FROM public.demo_trabajadores
 WHERE nombres='CARLOS' AND apellidos='RAMIREZ';
 SELECT horas_programadas INTO STRICT nov_horas
 FROM public.resumen_asistencia_demo('2026-11-01')
 WHERE id_trabajador=w;
 SELECT horas_programadas INTO STRICT dic_antes
 FROM public.resumen_asistencia_demo('2026-12-01')
 WHERE id_trabajador=w;
 PERFORM public.programar_horario_demo(w,1,'2026-12-01',true,'09:00','16:00',60);
 IF nov_horas <> (SELECT horas_programadas
   FROM public.resumen_asistencia_demo('2026-11-01')
   WHERE id_trabajador=w) THEN
  RAISE EXCEPTION 'Error: edicion de diciembre altero noviembre';
 END IF;
 SELECT horas_programadas INTO STRICT dic_despues
 FROM public.resumen_asistencia_demo('2026-12-01') WHERE id_trabajador=w;
 IF dic_despues>=dic_antes THEN
   RAISE EXCEPTION 'Error: cambio de jornada no afecto diciembre';
 END IF;
END $$;
RESET ROLE;
ROLLBACK;
SELECT 'OK: calendario, cambios futuros e historia intacta' AS resultado;
