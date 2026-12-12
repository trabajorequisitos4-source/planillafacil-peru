-- Paso 2/3: escenario read-only que conserva el cálculo ONP/AFP aprobado.
-- No altera base pensionable ni aplica supuestos laborales de los ajustes.
CREATE OR REPLACE FUNCTION public.simular_escenario_conceptos_demo(p_periodo date)
RETURNS TABLE (
 id_trabajador uuid,
 nombres text,
 apellidos text,
 sistema_pension text,
 afp text,
 tipo_comision text,
 sueldo_base numeric,
 aporte_fondo numeric,
 prima_seguro numeric,
 comision_sueldo numeric,
 descuento_pension numeric,
 ingresos_referenciales numeric,
 descuentos_referenciales numeric,
 neto_pension_sin_ajustes numeric,
 neto_escenario numeric,
 cantidad_ajustes integer,
 requiere_revision boolean
)
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF (SELECT auth.uid()) IS NULL THEN
  RAISE EXCEPTION 'Debe iniciar sesión';
 END IF;
 IF p_periodo IS NULL OR extract(day FROM p_periodo)<>1 THEN
  RAISE EXCEPTION 'Periodo inválido';
 END IF;
 RETURN QUERY
 SELECT
  p.id_trabajador,p.nombres,p.apellidos,
  p.sistema_pension,p.afp,p.tipo_comision,
  p.remuneracion_bruta,
  p.aporte_fondo,p.prima_seguro,p.comision_sueldo,
  p.descuento_total,
  v.ingreso,v.descuento,
  p.neto_estimado,
  round(p.neto_estimado+v.ingreso-v.descuento,2),
  v.cantidad,
  (v.descuento>0 OR p.neto_estimado+v.ingreso-v.descuento<0)
 FROM public.simular_planilla_pensionaria_demo(p_periodo) p
 CROSS JOIN LATERAL (
  SELECT
   coalesce(sum(a.importe) FILTER(
    WHERE c.naturaleza='INGRESO_REFERENCIAL'),0)::numeric AS ingreso,
   coalesce(sum(a.importe) FILTER(
    WHERE c.naturaleza='DESCUENTO_REFERENCIAL'),0)::numeric AS descuento,
   count(a.id_ajuste)::integer AS cantidad
  FROM public.demo_ajustes_simulacion a
  JOIN public.demo_conceptos_simulacion c ON c.codigo=a.codigo
  WHERE a.id_trabajador=p.id_trabajador
   AND a.periodo=p_periodo
   AND a.activo
   AND a.id_demo IN (
     SELECT d.id_demo FROM public.entornos_demo d
     WHERE d.id_usuario=(SELECT auth.uid())
       AND d.fecha_inicio<=now()
       AND d.fecha_vencimiento>now()
   )
 ) v;
END;
$$;
REVOKE ALL ON FUNCTION public.simular_escenario_conceptos_demo(date)
FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.simular_escenario_conceptos_demo(date) TO authenticated;
