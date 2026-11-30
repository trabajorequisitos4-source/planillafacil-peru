-- Quinta categoría: simulación mensual por información explícita (fuente SUNAT).
-- No consulta ni modifica históricos fiscales de trabajadores.
CREATE OR REPLACE FUNCTION public.simular_quinta_mensual_demo(
 p_trabajador uuid,p_periodo date,p_remuneracion_mensual numeric,
 p_ingresos_anteriores numeric,p_gratificaciones_ordinarias numeric,
 p_retenciones_corte numeric
)
RETURNS TABLE (
 periodo date,
 uit_2026 numeric,
 meses_remuneracion_proyectados integer,
 divisor_sunat integer,
 ingresos_anuales_estimados numeric,
 renta_neta_estimada numeric,
 impuesto_anual_estimado numeric,
 retenciones_de_corte_declaradas numeric,
 retencion_mensual_referencial numeric,
 bloquea_emision boolean,
 advertencia text
)
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE
 v_actor uuid:=(SELECT auth.uid());
 v_demo uuid;
 v_uit numeric;
 v_mes integer;
 v_meses integer;
 v_divisor integer;
 v_proyeccion numeric;
 v_base numeric;
 v_impuesto numeric;
 v_retencion numeric;
BEGIN
 IF v_actor IS NULL OR p_trabajador IS NULL OR p_periodo IS NULL
 OR extract(day FROM p_periodo)<>1
 OR p_remuneracion_mensual IS NULL OR p_ingresos_anteriores IS NULL
 OR p_gratificaciones_ordinarias IS NULL OR p_retenciones_corte IS NULL
 OR p_remuneracion_mensual<0 OR p_ingresos_anteriores<0
 OR p_gratificaciones_ordinarias<0 OR p_retenciones_corte<0
 OR greatest(p_remuneracion_mensual,p_ingresos_anteriores,
 p_gratificaciones_ordinarias,p_retenciones_corte)>10000000
 OR p_remuneracion_mensual<>round(p_remuneracion_mensual,2)
 OR p_ingresos_anteriores<>round(p_ingresos_anteriores,2)
 OR p_gratificaciones_ordinarias<>round(p_gratificaciones_ordinarias,2)
 OR p_retenciones_corte<>round(p_retenciones_corte,2) THEN
  RAISE EXCEPTION 'Datos tributarios incompletos o inválidos';
 END IF;
 SELECT d.id_demo INTO v_demo FROM public.entornos_demo d
 WHERE d.id_usuario=v_actor AND d.fecha_inicio<=now() AND d.fecha_vencimiento>now();
 IF v_demo IS NULL OR NOT EXISTS(
 SELECT 1 FROM public.demo_trabajadores t
 WHERE t.id_demo=v_demo AND t.id_trabajador=p_trabajador
 AND t.fecha_ingreso<(p_periodo+interval '1 month')::date) THEN
  RAISE EXCEPTION 'Demo o trabajador no autorizado';
 END IF;
 SELECT valor INTO v_uit FROM public.demo_parametros_legales_referencia
 WHERE codigo='UIT' AND vigente_desde<=p_periodo AND vigente_hasta>p_periodo;
 IF v_uit IS NULL THEN RAISE EXCEPTION 'No existe UIT validada para este ejercicio'; END IF;
 v_mes:=extract(month FROM p_periodo)::integer;
 v_meses:=13-v_mes;
 v_divisor:=CASE
 WHEN v_mes BETWEEN 1 AND 3 THEN 12
 WHEN v_mes=4 THEN 9
 WHEN v_mes BETWEEN 5 AND 7 THEN 8
 WHEN v_mes=8 THEN 5
 WHEN v_mes BETWEEN 9 AND 11 THEN 4
 ELSE 1 END;
 IF v_mes<=3 AND p_retenciones_corte<>0 THEN
  RAISE EXCEPTION 'Entre enero y marzo las retenciones de corte deben ser cero';
 END IF;
 v_proyeccion:=p_remuneracion_mensual*v_meses+
 p_ingresos_anteriores+p_gratificaciones_ordinarias;
 v_base:=greatest(v_proyeccion-7*v_uit,0);
 v_impuesto:=round(
 least(v_base,5*v_uit)*0.08+
 least(greatest(v_base-5*v_uit,0),15*v_uit)*0.14+
 least(greatest(v_base-20*v_uit,0),15*v_uit)*0.17+
 least(greatest(v_base-35*v_uit,0),10*v_uit)*0.20+
 greatest(v_base-45*v_uit,0)*0.30,2);
 v_retencion:=greatest(round((v_impuesto-p_retenciones_corte)/v_divisor,2),0);
 RETURN QUERY SELECT
 p_periodo,v_uit,v_meses,v_divisor,v_proyeccion,v_base,v_impuesto,
 p_retenciones_corte,v_retencion,true,
 ('Estimación no declarable: el usuario proporciona ingresos anteriores, '||
 'gratificaciones ordinarias y retenciones según el CORTE SUNAT del mes. '||
 'Falta acreditar rentas de otras empresas, conceptos tributables, '||
 'bonificaciones extraordinarias del mes, retenciones efectivas y '||
 'ajustes correspondientes. La estimación no puede guardarse como retención legal.')::text;
END;
$$;
REVOKE ALL ON FUNCTION public.simular_quinta_mensual_demo(uuid,date,numeric,numeric,numeric,numeric)
FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.simular_quinta_mensual_demo(uuid,date,numeric,numeric,numeric,numeric)
TO authenticated;
