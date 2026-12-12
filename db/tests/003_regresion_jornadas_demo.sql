-- Prueba no destructiva del reporte de jornadas (datos demo ficticios).
-- Usa la identidad del propietario de la unica demo existente para validar RLS.
BEGIN;
SELECT set_config('request.jwt.claim.sub',
 (SELECT id_usuario::text FROM public.entornos_demo LIMIT 1),true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE v_res record; v_trabajadores integer;
BEGIN
 SELECT count(*) INTO v_trabajadores
 FROM public.resumen_asistencia_demo(DATE '2026-11-01');
 IF v_trabajadores<>6 THEN RAISE EXCEPTION 'Se esperaban 6 trabajadores'; END IF;

 SELECT sum(dias_programados) dias,
        sum(dias_con_registro) registrados,
        sum(dias_sin_registro) pendientes,
        sum(tardanzas) tardanzas,
        sum(minutos_tardanza) minutos,
        sum(horas_programadas) horas
 INTO v_res
 FROM public.resumen_asistencia_demo(DATE '2026-11-01');

 IF v_res.dias<>126 OR v_res.registrados<>9 OR v_res.pendientes<>117
   OR v_res.tardanzas<>2 OR v_res.minutos<>35 OR v_res.horas<>1008
 THEN RAISE EXCEPTION 'Resumen no coincide: %',row_to_json(v_res);
 END IF;
END $$;
RESET ROLE;
ROLLBACK;
SELECT 'OK: seis trabajadores, 126 dias, 9 registros, 117 pendientes' AS prueba;
