-- Matriz de cobertura documental, distinta de la validación legal.
CREATE OR REPLACE FUNCTION public.matriz_cobertura_evidencias_demo(p_periodo date)
RETURNS TABLE(
 codigo text,nombre text,ambito text,
 expedientes integer,pendientes integer,
 revisados integer,observados integer,descartados integer,
 tiene_evidencia_revisada boolean,
 habilitado_para_calculo boolean
)
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE v_demo uuid;
BEGIN
 IF (SELECT auth.uid()) IS NULL THEN RAISE EXCEPTION 'Debe iniciar sesión'; END IF;
 IF p_periodo IS NULL OR extract(day FROM p_periodo)<>1 THEN
  RAISE EXCEPTION 'Periodo inválido'; END IF;
 SELECT d.id_demo INTO v_demo FROM public.entornos_demo d
 WHERE d.id_usuario=(SELECT auth.uid()) AND d.fecha_inicio<=now()
 AND d.fecha_vencimiento>now();
 IF v_demo IS NULL THEN RAISE EXCEPTION 'Demo no disponible'; END IF;
 RETURN QUERY
 SELECT c.codigo,c.nombre,b.ambito,
  count(e.id_expediente)::integer,
  count(e.id_expediente) FILTER(WHERE e.estado='PENDIENTE_REVISION')::integer,
  count(e.id_expediente) FILTER(WHERE e.estado='EVIDENCIA_REVISADA')::integer,
  count(e.id_expediente) FILTER(WHERE e.estado='OBSERVADA')::integer,
  count(e.id_expediente) FILTER(WHERE e.estado='DESCARTADA')::integer,
  (count(e.id_expediente) FILTER(WHERE e.estado='EVIDENCIA_REVISADA')>0),
  false
 FROM public.catalogo_conceptos_laborales_demo c
 JOIN public.conceptos_laborales_reglas_demo r ON r.codigo=c.codigo
 CROSS JOIN LATERAL (
  SELECT unnest(ARRAY['ONP','AFP','ESSALUD','RENTA_QUINTA','CTS','GRATIFICACIONES'])::text AS ambito
 ) b
 LEFT JOIN public.demo_expedientes_normativos e
 ON e.id_regla=r.id_regla AND e.id_demo=v_demo AND e.ambito=b.ambito
 WHERE r.vigente_desde<=p_periodo
 AND (r.vigente_hasta IS NULL OR r.vigente_hasta>p_periodo)
 GROUP BY c.codigo,c.nombre,b.ambito
 ORDER BY c.codigo,b.ambito;
END;
$$;
REVOKE ALL ON FUNCTION public.matriz_cobertura_evidencias_demo(date)
FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.matriz_cobertura_evidencias_demo(date)
TO authenticated;
