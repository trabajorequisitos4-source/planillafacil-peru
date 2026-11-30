-- Diagnóstico read-only y fail-closed; NO cambia planillas.
CREATE OR REPLACE FUNCTION public.diagnostico_previo_planilla_demo(p_periodo date)
RETURNS TABLE(control text,resultado text,detalle text,bloquea_emision boolean)
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE
 v_demo uuid;
 v_trabajadores integer;
 v_ajustes integer;
 v_conceptos_total integer;
 v_conceptos_pendientes integer;
 v_pensiones_ok boolean:=false;
 v_motivo_pension text:='No verificado';
BEGIN
 IF (SELECT auth.uid()) IS NULL THEN RAISE EXCEPTION 'Debe iniciar sesión'; END IF;
 IF p_periodo IS NULL OR extract(day FROM p_periodo)<>1 THEN
  RAISE EXCEPTION 'Periodo inválido'; END IF;
 SELECT d.id_demo INTO v_demo FROM public.entornos_demo d
 WHERE d.id_usuario=(SELECT auth.uid()) AND d.fecha_inicio<=now()
  AND d.fecha_vencimiento>now();
 IF v_demo IS NULL THEN RAISE EXCEPTION 'Demo no disponible'; END IF;

 SELECT count(*)::integer INTO v_trabajadores
 FROM public.demo_trabajadores t WHERE t.id_demo=v_demo
 AND t.fecha_ingreso<(p_periodo+interval '1 month')::date;

 BEGIN
  PERFORM 1 FROM public.simular_planilla_pensionaria_demo(p_periodo);
  v_pensiones_ok:=true;
  v_motivo_pension:='La simulación pensionaria existente respondió para este periodo';
 EXCEPTION WHEN OTHERS THEN
  v_pensiones_ok:=false;
  v_motivo_pension:='Sin parámetros pensionarios aprobados para simular este periodo';
 END;

 SELECT count(*)::integer INTO v_ajustes FROM public.demo_ajustes_simulacion a
 WHERE a.id_demo=v_demo AND a.periodo=p_periodo AND a.activo;

 SELECT count(*)::integer,count(*) FILTER(WHERE NOT habilitado_para_calculo)::integer
 INTO v_conceptos_total,v_conceptos_pendientes
 FROM public.matriz_conceptos_laborales_demo(p_periodo);

 RETURN QUERY
 SELECT 'TRABAJADORES'::text,
  CASE WHEN v_trabajadores>0 THEN 'OK' ELSE 'BLOQUEADO' END::text,
  ('Empleados elegibles en el demo: '||v_trabajadores)::text,
  v_trabajadores=0
 UNION ALL
 SELECT 'PENSIONES'::text,
  CASE WHEN v_pensiones_ok THEN 'OK' ELSE 'BLOQUEADO' END::text,
  v_motivo_pension,v_pensiones_ok IS FALSE
 UNION ALL
 SELECT 'REGLAS_LABORALES'::text,'BLOQUEADO'::text,
  ('Matriz educativa: '||v_conceptos_total||' conceptos, '||
   v_conceptos_pendientes||' sin validación legal. No existe todavía motor integral de planillas.')::text,
  true
 UNION ALL
 SELECT 'AJUSTES_HIPOTETICOS'::text,
  CASE WHEN v_ajustes=0 THEN 'INFORMATIVO' ELSE 'REQUIERE_REVISION' END::text,
  ('Ajustes educativos activos: '||v_ajustes||'. Nunca se incluyen como descuento legal.')::text,
  false;
END;
$$;
REVOKE ALL ON FUNCTION public.diagnostico_previo_planilla_demo(date)
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.diagnostico_previo_planilla_demo(date)
 TO authenticated;
