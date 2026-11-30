-- Calendario diario de asistencia con horarios versionados.
-- Una incidencia en dia no programado debe verse igualmente.
CREATE OR REPLACE FUNCTION public.calendario_asistencia_demo(p_periodo date)
RETURNS TABLE (
 id_trabajador uuid,
 nombres text,
 apellidos text,
 fecha date,
 dia_programado boolean,
 inicio time,
 fin time,
 incidencia text,
 minutos_tardanza integer,
 estado_visual text
)
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=''
AS $$
DECLARE
 v_demo uuid;
BEGIN
 IF (SELECT auth.uid()) IS NULL THEN RAISE EXCEPTION 'Inicie sesion'; END IF;
 IF p_periodo IS NULL OR extract(day FROM p_periodo) <> 1 THEN
  RAISE EXCEPTION 'Periodo invalido';
 END IF;
 SELECT d.id_demo INTO v_demo FROM public.entornos_demo d
 WHERE d.id_usuario=(SELECT auth.uid())
 AND d.fecha_inicio<=now() AND d.fecha_vencimiento>now();
 IF v_demo IS NULL THEN RAISE EXCEPTION 'Demostracion no activa'; END IF;

 RETURN QUERY
 SELECT t.id_trabajador,t.nombres::text,t.apellidos::text,
   dias.dia::date,
   COALESCE(h.laborable,FALSE),
   h.inicio,h.fin,
   i.tipo,i.minutos_tardanza,
   CASE WHEN i.id_incidencia IS NOT NULL THEN 'REGISTRADO'
        WHEN h.laborable IS TRUE THEN 'PENDIENTE'
        ELSE 'SIN_JORNADA'
   END::text
 FROM public.demo_trabajadores t
 JOIN LATERAL generate_series(
   greatest(t.fecha_ingreso,p_periodo),
   (p_periodo+interval '1 month'-interval '1 day')::date,
   interval '1 day'
 ) AS dias(dia) ON TRUE
 LEFT JOIN public.demo_horarios_vigencias h
   ON h.id_trabajador=t.id_trabajador
   AND h.dia_semana=extract(isodow FROM dias.dia)::int
   AND dias.dia::date>=h.vigente_desde
   AND (h.vigente_hasta IS NULL OR dias.dia::date<h.vigente_hasta)
 LEFT JOIN public.demo_incidencias_asistencia i
   ON i.id_trabajador=t.id_trabajador AND i.fecha=dias.dia::date
 WHERE t.id_demo=v_demo
   AND t.fecha_ingreso<(p_periodo+interval '1 month')::date
 ORDER BY t.apellidos,t.nombres,dias.dia;
END;
$$;
REVOKE ALL ON FUNCTION public.calendario_asistencia_demo(date)
  FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.calendario_asistencia_demo(date) TO authenticated;
