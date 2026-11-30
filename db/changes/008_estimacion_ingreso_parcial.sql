-- Estimación educativa del ingreso durante un mes.
-- NO es liquidación oficial ni modifica planillas emitidas.
-- Regla de ejemplo: sueldo mensual / 30, sin superar 30 días.
-- Para empleados presentes desde el inicio del mes: sueldo mensual íntegro.
CREATE OR REPLACE FUNCTION public.estimar_ingreso_parcial_demo(p_periodo date)
RETURNS TABLE (
  id_trabajador uuid,
  nombres text,
  apellidos text,
  fecha_ingreso date,
  periodo date,
  dias_calendario_en_mes integer,
  dias_base_30 integer,
  sueldo_mensual numeric,
  remuneracion_referencial numeric,
  es_ingreso_parcial boolean
)
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=''
AS $$
DECLARE
  v_demo uuid;
  v_fin date;
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'Debe iniciar sesion';
  END IF;

  IF p_periodo IS NULL OR extract(day FROM p_periodo) <> 1 THEN
    RAISE EXCEPTION 'Seleccione el primer dia del periodo';
  END IF;

  SELECT d.id_demo INTO v_demo
  FROM public.entornos_demo d
  WHERE d.id_usuario=(SELECT auth.uid())
    AND d.fecha_inicio<=now()
    AND d.fecha_vencimiento>now();

  IF v_demo IS NULL THEN
    RAISE EXCEPTION 'No existe demostracion activa';
  END IF;

  v_fin := (p_periodo + interval '1 month' - interval '1 day')::date;

  RETURN QUERY
  WITH periodos AS (
    SELECT t.id_trabajador, t.nombres::text AS nombres,
      t.apellidos::text AS apellidos,t.fecha_ingreso,t.sueldo,
      CASE
        WHEN t.fecha_ingreso<=p_periodo
          THEN (v_fin-p_periodo+1)::integer
        ELSE (v_fin-t.fecha_ingreso+1)::integer
      END AS dias_calendario,
      (t.fecha_ingreso>p_periodo) AS parcial
    FROM public.demo_trabajadores t
    WHERE t.id_demo=v_demo
      AND t.fecha_ingreso<=v_fin
  )
  SELECT
    p.id_trabajador,p.nombres,p.apellidos,p.fecha_ingreso,
    p_periodo,
    p.dias_calendario,
    CASE WHEN p.parcial THEN least(30,p.dias_calendario)
      ELSE 30 END AS dias_base_30,
    p.sueldo AS sueldo_mensual,
    CASE WHEN p.parcial
      THEN round(p.sueldo*least(30,p.dias_calendario)/30,2)
      ELSE p.sueldo END AS remuneracion_referencial,
    p.parcial AS es_ingreso_parcial
  FROM periodos p
  ORDER BY p.apellidos,p.nombres,p.id_trabajador;
END;
$$;

REVOKE ALL ON FUNCTION public.estimar_ingreso_parcial_demo(date)
FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.estimar_ingreso_parcial_demo(date)
TO authenticated;
