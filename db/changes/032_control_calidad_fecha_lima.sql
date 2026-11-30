-- Calidad de datos DEMO: lectura diagnóstica que nunca autoriza ni genera pagos.
CREATE OR REPLACE FUNCTION public.control_calidad_planilla_demo(p_periodo date)
RETURNS TABLE(
 codigo text,grupo text,estado text,valor integer,detalle text,bloquea_emision boolean
)
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE
 v_usuario uuid:=(SELECT auth.uid());
 v_demo uuid;
 v_total_trabajadores integer;
 v_pendientes_asistencia integer;
 v_programados_futuros integer;
 v_pendientes_revision integer;
 v_fuera_jornada integer;
 v_ajustes integer;
 v_coberturas integer;
 v_evidencias integer;
 v_reglas_listas integer;
 v_periodo_estado text;
 v_pension text;
 v_pension_detalle text;
BEGIN
 IF v_usuario IS NULL OR p_periodo IS NULL OR extract(day FROM p_periodo)<>1 THEN
   RAISE EXCEPTION 'Sesión o periodo inválido';
 END IF;
 SELECT d.id_demo INTO v_demo FROM public.entornos_demo d
 WHERE d.id_usuario=v_usuario AND d.fecha_inicio<=now() AND d.fecha_vencimiento>now();
 IF v_demo IS NULL THEN RAISE EXCEPTION 'Demo no disponible'; END IF;

 SELECT count(*)::integer INTO v_total_trabajadores
 FROM public.demo_trabajadores t
 WHERE t.id_demo=v_demo AND t.fecha_ingreso<(p_periodo+interval '1 month')::date;

 -- Separar días vencidos de días futuros según la fecha civil de Lima.
 SELECT count(*) FILTER(WHERE c.estado_visual='PENDIENTE'
   AND c.fecha <= (now() AT TIME ZONE 'America/Lima')::date)::integer,
  count(*) FILTER(WHERE c.estado_visual='PENDIENTE'
   AND c.fecha > (now() AT TIME ZONE 'America/Lima')::date)::integer
 INTO v_pendientes_asistencia,v_programados_futuros
 FROM public.calendario_asistencia_demo(p_periodo) c;

 SELECT coalesce(sum(a.incidencias_fuera_horario),0)::integer
 INTO v_fuera_jornada
 FROM public.resumen_asistencia_demo(p_periodo) a;

 SELECT count(*)::integer INTO v_pendientes_revision
 FROM public.demo_incidencias_asistencia i
 JOIN public.demo_incidencias_revisiones r ON r.id_incidencia=i.id_incidencia
 WHERE i.id_demo=v_demo
 AND i.fecha>=p_periodo AND i.fecha<(p_periodo+interval '1 month')::date
 AND r.estado='PENDIENTE';

 SELECT count(*)::integer INTO v_ajustes
 FROM public.demo_ajustes_simulacion a
 WHERE a.id_demo=v_demo AND a.periodo=p_periodo AND a.activo;

 SELECT count(*)::integer,
  count(*) FILTER(WHERE tiene_evidencia_revisada)::integer,
  count(*) FILTER(WHERE habilitado_para_calculo)::integer
 INTO v_coberturas,v_evidencias,v_reglas_listas
 FROM public.matriz_cobertura_evidencias_demo(p_periodo);

 SELECT p.estado INTO v_periodo_estado
 FROM public.demo_periodos_asistencia p WHERE p.id_demo=v_demo AND p.periodo=p_periodo;

 SELECT d.resultado,d.detalle INTO v_pension,v_pension_detalle
 FROM public.diagnostico_previo_planilla_demo(p_periodo) d WHERE d.control='PENSIONES';

 RETURN QUERY SELECT 'TRABAJADORES'::text,'DATOS'::text,
 CASE WHEN v_total_trabajadores>0 THEN 'CORRECTO' ELSE 'BLOQUEADO' END::text,
 v_total_trabajadores,('Empleados elegibles: '||v_total_trabajadores)::text,
 v_total_trabajadores=0;
 RETURN QUERY SELECT 'PENSIONES'::text,'CALCULO'::text,
 CASE WHEN v_pension='OK' THEN 'CORRECTO' ELSE 'BLOQUEADO' END::text,
 CASE WHEN v_pension='OK' THEN 1 ELSE 0 END::integer,
 coalesce(v_pension_detalle,'Parámetros pensionarios no disponibles')::text,
 coalesce(v_pension,'BLOQUEADO')<>'OK';
 RETURN QUERY SELECT 'DIAS_SIN_REGISTRO'::text,'ASISTENCIA'::text,
 CASE WHEN v_pendientes_asistencia=0 THEN 'CORRECTO' ELSE 'REQUIERE_REVISION' END::text,
 v_pendientes_asistencia,
 ('Días programados sin registro hasta hoy (hora de Lima): '||v_pendientes_asistencia||
  '; días futuros aún no exigibles: '||v_programados_futuros||
  '. Sin registro NO significa inasistencia ni autoriza descuentos.')::text,
 v_pendientes_asistencia>0;
 RETURN QUERY SELECT 'REVISIONES_PENDIENTES'::text,'ASISTENCIA'::text,
 CASE WHEN v_pendientes_revision=0 THEN 'CORRECTO' ELSE 'REQUIERE_REVISION' END::text,
 v_pendientes_revision,
 ('Incidencias pendientes de revisión independiente: '||v_pendientes_revision)::text,
 v_pendientes_revision>0;
 RETURN QUERY SELECT 'FUERA_DE_JORNADA'::text,'ASISTENCIA'::text,
 CASE WHEN v_fuera_jornada=0 THEN 'CORRECTO' ELSE 'REQUIERE_REVISION' END::text,
 v_fuera_jornada,
 ('Incidencias anotadas fuera de jornada programada: '||v_fuera_jornada)::text,
 v_fuera_jornada>0;
 RETURN QUERY SELECT 'CIERRE_ASISTENCIA'::text,'ASISTENCIA'::text,
 CASE WHEN v_periodo_estado='CERRADO' THEN 'CORRECTO' ELSE 'BLOQUEADO' END::text,
 CASE WHEN v_periodo_estado='CERRADO' THEN 1 ELSE 0 END::integer,
 ('Estado del periodo de asistencia: '||coalesce(v_periodo_estado,'NO_INICIADO'))::text,
 coalesce(v_periodo_estado,'NO_INICIADO')<>'CERRADO';
 RETURN QUERY SELECT 'AJUSTES_EDUCATIVOS'::text,'ESCENARIOS'::text,
 CASE WHEN v_ajustes=0 THEN 'INFORMATIVO' ELSE 'REQUIERE_REVISION' END::text,
 v_ajustes,
 ('Ajustes de demostración activos: '||v_ajustes||
 '. No son conceptos laborales aprobados.')::text,false;
 RETURN QUERY SELECT 'COBERTURA_DOCUMENTAL'::text,'NORMATIVA'::text,
 'INFORMATIVO'::text,v_evidencias,
 ('Evidencias examinadas: '||v_evidencias||' de '||v_coberturas||
 '. Revisar una evidencia NO aprueba su clasificación.')::text,false;
 RETURN QUERY SELECT 'REGLAS_LABORALES'::text,'NORMATIVA'::text,
 'BLOQUEADO'::text,v_reglas_listas,
 'El motor legal integral aún no está aprobado: EsSalud, renta quinta, CTS, gratificaciones y demás reglas no son computables.'::text,
 true;
 RETURN QUERY SELECT 'EMISION_INTEGRAL'::text,'NOMINA'::text,
 'BLOQUEADO'::text,0::integer,
 'NO APTO PARA PAGO: este control es informativo; no existe una emisión legal integrada habilitada.'::text,true;
END;
$$;
REVOKE ALL ON FUNCTION public.control_calidad_planilla_demo(date)
FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.control_calidad_planilla_demo(date) TO authenticated;
