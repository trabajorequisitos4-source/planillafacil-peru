-- PlanillaFácil Perú: auditoría de integridad de snapshots históricos, solo lectura.
-- No se modifica el motor, no se corrigen datos automáticamente ni se habilitan pagos.
CREATE OR REPLACE FUNCTION public.auditar_integridad_planilla_demo(p_periodo date)
RETURNS TABLE(
  codigo text,
  estado text,
  cantidad integer,
  explicacion text,
  requiere_revision boolean
)
LANGUAGE plpgsql STABLE SECURITY INVOKER
SET search_path TO ''
AS $fn$
DECLARE
  v_actor uuid := (SELECT auth.uid());
  v_demo uuid;
  v_planilla uuid;
  v_detalles integer;
  v_invalidos integer;
  v_faltantes integer;
  v_aritmetica integer;
  v_cruzados integer;
  v_duplicados integer;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Debe iniciar sesión' USING ERRCODE='28000';
  END IF;
  IF p_periodo IS NULL OR extract(day FROM p_periodo)<>1 THEN
    RAISE EXCEPTION 'Periodo inválido' USING ERRCODE='22023';
  END IF;

  SELECT d.id_demo INTO v_demo
  FROM public.entornos_demo d
  WHERE d.id_usuario=v_actor;
  IF v_demo IS NULL THEN
    RAISE EXCEPTION 'No existe un entorno de demostración de esta cuenta' USING ERRCODE='42501';
  END IF;

  SELECT p.id_planilla INTO v_planilla
  FROM public.demo_planillas p
  WHERE p.id_demo=v_demo AND p.periodo=p_periodo;

  IF v_planilla IS NULL THEN
    RETURN QUERY SELECT
      'PLANILLA_NO_EXISTE'::text,'INFORMATIVO'::text,0,
      'Todavía no existe una planilla de demostración para este mes.'::text,false;
    RETURN;
  END IF;

  SELECT count(*)::integer INTO v_detalles
  FROM public.demo_planilla_detalle dt
  WHERE dt.id_demo=v_demo AND dt.id_planilla=v_planilla;

  RETURN QUERY SELECT
    'DETALLES'::text,
    CASE WHEN v_detalles=0 THEN 'REVISAR' ELSE 'INFORMATIVO' END::text,
    v_detalles,
    ('Registros de remuneración almacenados: '||v_detalles)::text,
    v_detalles=0;

  SELECT count(*)::integer INTO v_invalidos
  FROM public.demo_planilla_detalle dt
  WHERE dt.id_demo=v_demo AND dt.id_planilla=v_planilla
    AND (dt.remuneracion_bruta IS NULL OR dt.remuneracion_bruta<0);
  RETURN QUERY SELECT
    'REMUNERACION_INVALIDA'::text,
    CASE WHEN v_invalidos>0 THEN 'REVISAR' ELSE 'CORRECTO' END::text,
    v_invalidos,
    'Remuneraciones históricas negativas o sin importe.'::text,
    v_invalidos>0;

  SELECT count(*)::integer INTO v_duplicados
  FROM (
    SELECT dt.id_trabajador
    FROM public.demo_planilla_detalle dt
    WHERE dt.id_demo=v_demo AND dt.id_planilla=v_planilla
    GROUP BY dt.id_trabajador HAVING count(*)>1
  ) duplicados;
  RETURN QUERY SELECT
    'TRABAJADORES_DUPLICADOS'::text,
    CASE WHEN v_duplicados>0 THEN 'REVISAR' ELSE 'CORRECTO' END::text,
    v_duplicados,
    'Trabajadores con más de un registro de detalle en la misma planilla.'::text,
    v_duplicados>0;

  SELECT count(*)::integer INTO v_cruzados
  FROM public.demo_planilla_detalle dt
  LEFT JOIN public.demo_trabajadores t
    ON t.id_demo=dt.id_demo AND t.id_trabajador=dt.id_trabajador
  WHERE dt.id_demo=v_demo AND dt.id_planilla=v_planilla
    AND t.id_trabajador IS NULL;
  RETURN QUERY SELECT
    'REFERENCIAS_TRABAJADOR'::text,
    CASE WHEN v_cruzados>0 THEN 'REVISAR' ELSE 'CORRECTO' END::text,
    v_cruzados,
    'Detalles que ya no tienen un trabajador vinculado dentro del mismo entorno.'::text,
    v_cruzados>0;

  SELECT count(*)::integer INTO v_faltantes
  FROM public.demo_planilla_detalle dt
  LEFT JOIN public.demo_pension_snapshots ps
    ON ps.id_detalle=dt.id_detalle AND ps.id_demo=dt.id_demo
  WHERE dt.id_demo=v_demo AND dt.id_planilla=v_planilla
    AND ps.id_detalle IS NULL;
  RETURN QUERY SELECT
    'SNAPSHOTS_PENSION_FALTANTES'::text,
    CASE WHEN v_faltantes>0 THEN 'REVISAR' ELSE 'CORRECTO' END::text,
    v_faltantes,
    'Detalles sin snapshot pensionario. Puede tratarse de una simulación antigua; no es un neto validado.'::text,
    v_faltantes>0;

  SELECT count(*)::integer INTO v_aritmetica
  FROM public.demo_planilla_detalle dt
  JOIN public.demo_pension_snapshots ps
    ON ps.id_detalle=dt.id_detalle AND ps.id_demo=dt.id_demo
  WHERE dt.id_demo=v_demo AND dt.id_planilla=v_planilla
    AND (
      ps.descuento_total<0 OR ps.aporte_fondo<0
      OR ps.prima_seguro<0 OR ps.comision_sueldo<0
      OR abs(round((coalesce(ps.aporte_fondo,0)+coalesce(ps.prima_seguro,0)+coalesce(ps.comision_sueldo,0))::numeric,2)-round(ps.descuento_total,2))>0.01
      OR abs(round((dt.remuneracion_bruta-ps.descuento_total)::numeric,2)-round(ps.neto_estimado,2))>0.01
    );
  RETURN QUERY SELECT
    'ARITMETICA_PENSION'::text,
    CASE WHEN v_aritmetica>0 THEN 'REVISAR' ELSE 'CORRECTO' END::text,
    v_aritmetica,
    'Snapshots con importes negativos o sumas/descuentos inconsistentes (tolerancia de un céntimo).'::text,
    v_aritmetica>0;

  -- Este informe compara datos existentes, no certifica cálculos ni regímenes legales.
  RETURN QUERY SELECT
    'VALIDEZ_LEGAL'::text,'NO_VALIDADO'::text,1,
    'La integridad aritmética no habilita pagos, declaraciones ni boletas oficiales.'::text,true;
END;
$fn$;

REVOKE ALL ON FUNCTION public.auditar_integridad_planilla_demo(date)
  FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.auditar_integridad_planilla_demo(date)
  TO authenticated;

COMMENT ON FUNCTION public.auditar_integridad_planilla_demo(date)
  IS 'Inspecciona la integridad de planillas históricas del dueño; no cambia datos ni habilita pagos.';
