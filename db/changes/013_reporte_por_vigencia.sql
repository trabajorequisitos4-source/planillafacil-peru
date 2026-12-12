-- Reporte de asistencias SEGÚN HORARIO VIGENTE EN CADA FECHA. No altera datos.
-- Reporte de cobertura: dia programado vs incidencia registrada.
-- Sin incidencia NO significa inasistencia; no calcula pagos.
CREATE OR REPLACE FUNCTION public.resumen_asistencia_demo(p_periodo date)
RETURNS TABLE(
 id_trabajador uuid,
 nombres text,
 apellidos text,
 dias_configurados integer,
 dias_programados integer,
 dias_con_registro integer,
 dias_sin_registro integer,
 asistencias integer,
 inasistencias_reportadas integer,
 tardanzas integer,
 minutos_tardanza integer,
 permisos integer,
 descansos_medicos integer,
 vacaciones_reportadas integer,
 incidencias_fuera_horario integer,
 horas_programadas numeric
)
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=''
AS $$
DECLARE v_demo uuid;
BEGIN
 IF (SELECT auth.uid()) IS NULL THEN
  RAISE EXCEPTION 'Debe iniciar sesion';
 END IF;
 IF p_periodo IS NULL OR EXTRACT(DAY FROM p_periodo) <> 1 THEN
  RAISE EXCEPTION 'Periodo debe comenzar el primer dia del mes';
 END IF;
 SELECT d.id_demo INTO v_demo FROM public.entornos_demo d
 WHERE d.id_usuario=(SELECT auth.uid())
 AND d.fecha_inicio<=now() AND d.fecha_vencimiento>now();
 IF v_demo IS NULL THEN RAISE EXCEPTION 'Demo no disponible'; END IF;

 RETURN QUERY
 WITH trabajadores AS (
   SELECT t.id_trabajador,t.nombres::text AS nombres,
     t.apellidos::text AS apellidos,t.fecha_ingreso
   FROM public.demo_trabajadores t
   WHERE t.id_demo=v_demo
     AND t.fecha_ingreso < (p_periodo+INTERVAL '1 month')::date
 ), jornadas AS (
   SELECT t.id_trabajador,g.fecha::date AS dia,
     h.inicio,h.fin,h.descanso_minutos,
     i.tipo,i.minutos_tardanza
   FROM trabajadores t
   JOIN LATERAL generate_series(
       greatest(t.fecha_ingreso,p_periodo),
       (p_periodo+INTERVAL '1 month' - INTERVAL '1 day')::date,
       INTERVAL '1 day') AS g(fecha) ON true
   JOIN public.demo_horarios_vigencias h
     ON h.id_trabajador=t.id_trabajador
     AND h.dia_semana=EXTRACT(ISODOW FROM g.fecha)::integer
     AND h.laborable
     AND h.vigente_desde<=g.fecha::date
     AND (h.vigente_hasta IS NULL OR h.vigente_hasta>g.fecha::date)
   LEFT JOIN public.demo_incidencias_asistencia i
     ON i.id_trabajador=t.id_trabajador AND i.fecha=g.fecha::date
 ), agregados AS (
 SELECT j.id_trabajador,
   COUNT(*)::integer programados,
   COUNT(j.tipo)::integer registrados,
   COUNT(*) FILTER(WHERE j.tipo='ASISTENCIA')::integer asistencias,
   COUNT(*) FILTER(WHERE j.tipo='INASISTENCIA')::integer inasistencias,
   COUNT(*) FILTER(WHERE j.tipo='TARDANZA')::integer tardanzas,
   COALESCE(SUM(j.minutos_tardanza),0)::integer minutos,
   COUNT(*) FILTER(WHERE j.tipo='PERMISO')::integer permisos,
   COUNT(*) FILTER(WHERE j.tipo='DESCANSO_MEDICO')::integer descansos,
   COUNT(*) FILTER(WHERE j.tipo='VACACIONES')::integer vacaciones,
   COALESCE(ROUND(SUM(
     EXTRACT(EPOCH FROM (j.fin-j.inicio))/3600
     - j.descanso_minutos/60.0
   )::numeric,2),0) horas
 FROM jornadas j GROUP BY j.id_trabajador
 ), config AS (
  SELECT h.id_trabajador,COUNT(DISTINCT h.dia_semana)::integer configurados
  FROM public.demo_horarios_vigencias h
  WHERE h.id_demo=v_demo AND h.laborable
    AND h.vigente_desde<(p_periodo+INTERVAL '1 month')::date
    AND (h.vigente_hasta IS NULL OR h.vigente_hasta>p_periodo)
  GROUP BY h.id_trabajador
 ), fuera AS (
  SELECT i.id_trabajador,COUNT(*)::integer cantidad
  FROM public.demo_incidencias_asistencia i
  WHERE i.id_demo=v_demo AND i.fecha>=p_periodo
    AND i.fecha<(p_periodo+INTERVAL '1 month')::date
    AND NOT EXISTS(
      SELECT 1 FROM public.demo_horarios_vigencias h
      WHERE h.id_trabajador=i.id_trabajador AND h.laborable
        AND h.dia_semana=EXTRACT(ISODOW FROM i.fecha)::integer
        AND h.vigente_desde<=i.fecha
        AND (h.vigente_hasta IS NULL OR h.vigente_hasta>i.fecha)
    )
  GROUP BY i.id_trabajador
 )
 SELECT t.id_trabajador,t.nombres,t.apellidos,
   coalesce(c.configurados,0),
   coalesce(a.programados,0),
   coalesce(a.registrados,0),
   coalesce(a.programados,0)-coalesce(a.registrados,0),
   coalesce(a.asistencias,0),
   coalesce(a.inasistencias,0),
   coalesce(a.tardanzas,0),
   coalesce(a.minutos,0),
   coalesce(a.permisos,0),
   coalesce(a.descansos,0),
   coalesce(a.vacaciones,0),
   coalesce(f.cantidad,0),
   coalesce(a.horas,0)
 FROM trabajadores t
 LEFT JOIN agregados a ON a.id_trabajador=t.id_trabajador
 LEFT JOIN config c ON c.id_trabajador=t.id_trabajador
 LEFT JOIN fuera f ON f.id_trabajador=t.id_trabajador
 ORDER BY t.apellidos,t.nombres,t.id_trabajador;
END;
$$;
REVOKE ALL ON FUNCTION public.resumen_asistencia_demo(date)
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.resumen_asistencia_demo(date) TO authenticated;