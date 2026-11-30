-- Protección operativa de la auditoría de decisiones normativas.
CREATE OR REPLACE FUNCTION public.normativa_auditoria_inmutable()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 RAISE EXCEPTION 'Historial normativo inmutable';
END;
$$;
REVOKE ALL ON FUNCTION public.normativa_auditoria_inmutable()
FROM PUBLIC,anon,authenticated;
CREATE TRIGGER normativa_auditoria_no_reescribir
BEFORE UPDATE OR DELETE ON public.demo_normativa_auditoria
FOR EACH ROW EXECUTE FUNCTION public.normativa_auditoria_inmutable();

-- Cuadro de progreso: incluso con evidencia revisada, jamás habilita liquidación.
CREATE OR REPLACE FUNCTION public.reporte_control_normativo_demo()
RETURNS TABLE(
 total_conceptos integer,total_expedientes integer,pendientes integer,
 evidencias_revisadas integer,observadas integer,descartadas integer,
 reglas_listas_para_calculo integer,estado_emision text
)
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE v_demo uuid;
BEGIN
 IF (SELECT auth.uid()) IS NULL THEN RAISE EXCEPTION 'Debe iniciar sesión'; END IF;
 SELECT d.id_demo INTO v_demo FROM public.entornos_demo d
 WHERE d.id_usuario=(SELECT auth.uid())
 AND d.fecha_inicio<=now() AND d.fecha_vencimiento>now();
 IF v_demo IS NULL THEN RAISE EXCEPTION 'Demo no disponible'; END IF;
 RETURN QUERY SELECT
  (SELECT count(*)::integer FROM public.catalogo_conceptos_laborales_demo),
  count(e.id_expediente)::integer,
  count(e.id_expediente) FILTER(WHERE e.estado='PENDIENTE_REVISION')::integer,
  count(e.id_expediente) FILTER(WHERE e.estado='EVIDENCIA_REVISADA')::integer,
  count(e.id_expediente) FILTER(WHERE e.estado='OBSERVADA')::integer,
  count(e.id_expediente) FILTER(WHERE e.estado='DESCARTADA')::integer,
  0::integer,'BLOQUEADO_POR_VALIDACION_LEGAL'::text
 FROM public.demo_expedientes_normativos e WHERE e.id_demo=v_demo;
END;
$$;
REVOKE ALL ON FUNCTION public.reporte_control_normativo_demo()
FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.reporte_control_normativo_demo()
TO authenticated;
