-- Lectura consolidada de pension: sin insertar, modificar ni recalcular planillas.
-- Solo permite leer trabajadores del entorno demo activo del usuario.
CREATE OR REPLACE FUNCTION public.simular_planilla_pensionaria_demo(
  p_periodo date
)
RETURNS TABLE (
  id_trabajador uuid,
  nombres text,
  apellidos text,
  sistema_pension text,
  afp text,
  tipo_comision text,
  remuneracion_bruta numeric,
  aporte_fondo numeric,
  prima_seguro numeric,
  comision_sueldo numeric,
  descuento_total numeric,
  neto_estimado numeric,
  comision_anual_saldo_pct numeric
)
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
  v_demo uuid;
  v_t record;
  v_calculo record;
  v_cantidad integer := 0;
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'Debe iniciar sesion';
  END IF;

  IF p_periodo IS NULL OR extract(day FROM p_periodo) <> 1 THEN
    RAISE EXCEPTION 'Periodo invalido: se requiere el primer dia del mes';
  END IF;

  SELECT d.id_demo INTO v_demo
  FROM public.entornos_demo d
  WHERE d.id_usuario = (SELECT auth.uid())
    AND d.fecha_inicio <= now()
    AND d.fecha_vencimiento > now();

  IF v_demo IS NULL THEN
    RAISE EXCEPTION 'El entorno de demostracion no esta activo';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.demo_trabajadores t
    WHERE t.id_demo=v_demo
      AND t.fecha_ingreso > p_periodo
      AND t.fecha_ingreso < (p_periodo + INTERVAL '1 month')::date
  ) THEN
    RAISE EXCEPTION 'Ingreso durante el mes: se requiere prorrateo todavia no implementado';
  END IF;

  FOR v_t IN
    SELECT t.id_trabajador,t.nombres::text AS nombres,
           t.apellidos::text AS apellidos,
           t.sistema_pension::text AS sistema,
           t.afp::text AS afp,t.tipo_comision::text AS comision,
           t.sueldo AS sueldo
    FROM public.demo_trabajadores t
    WHERE t.id_demo = v_demo AND t.fecha_ingreso <= p_periodo
    ORDER BY t.apellidos,t.nombres,t.id_trabajador
  LOOP
    IF v_t.sistema NOT IN ('ONP','AFP') THEN
      RAISE EXCEPTION 'Hay trabajadores sin sistema pensionario configurado';
    END IF;

    SELECT * INTO STRICT v_calculo
    FROM public.calcular_pension_periodo(
      v_t.sueldo,p_periodo,v_t.sistema,v_t.afp,v_t.comision
    );

    id_trabajador := v_t.id_trabajador;
    nombres := v_t.nombres;
    apellidos := v_t.apellidos;
    sistema_pension := v_t.sistema;
    afp := v_t.afp;
    tipo_comision := v_t.comision;
    remuneracion_bruta := v_t.sueldo;
    aporte_fondo := v_calculo.aporte_fondo;
    prima_seguro := v_calculo.prima_seguro;
    comision_sueldo := v_calculo.comision_sueldo;
    descuento_total := v_calculo.descuento_total;
    neto_estimado := v_calculo.neto_estimado;
    comision_anual_saldo_pct := v_calculo.comision_anual_saldo_pct;
    v_cantidad := v_cantidad + 1;

    RETURN NEXT;
  END LOOP;

  IF v_cantidad = 0 THEN
    RAISE EXCEPTION 'No hay trabajadores elegibles para el periodo';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.simular_planilla_pensionaria_demo(date)
  FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.simular_planilla_pensionaria_demo(date)
  TO authenticated;
