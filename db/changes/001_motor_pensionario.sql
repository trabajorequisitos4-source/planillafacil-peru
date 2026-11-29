-- Motor pensionario inicial: consulta exclusivamente versiones APROBADAS.
-- Tasas en PORCENTAJE: 13 significa 13%, no 0.13.
-- No se actualizan planillas historicas ni registros de trabajadores.

CREATE OR REPLACE FUNCTION public.obtener_tasa_pension_aprobada(
  p_codigo text, p_alcance text, p_periodo date
)
RETURNS numeric
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT v.valor
  FROM public.parametros_laborales_versiones v
  JOIN public.parametros_laborales p ON p.codigo = v.codigo
  WHERE v.codigo = p_codigo
    AND v.alcance = p_alcance
    AND v.estado = 'APROBADO'
    AND p.activo
    AND p_periodo >= v.vigencia_desde
    AND (v.vigencia_hasta IS NULL OR p_periodo < v.vigencia_hasta)
  LIMIT 1
$$;

REVOKE ALL ON FUNCTION public.obtener_tasa_pension_aprobada(text,text,date)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.obtener_tasa_pension_aprobada(text,text,date)
  TO authenticated;

CREATE OR REPLACE FUNCTION public.calcular_pension_periodo(
  p_remuneracion numeric,
  p_periodo date,
  p_sistema text,
  p_afp text DEFAULT NULL,
  p_tipo_comision text DEFAULT NULL
)
RETURNS TABLE (
  aporte_fondo numeric,
  prima_seguro numeric,
  comision_sueldo numeric,
  descuento_total numeric,
  neto_estimado numeric,
  comision_anual_saldo_pct numeric
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_periodo date;
  v_aporte_pct numeric;
  v_prima_pct numeric;
  v_tope numeric;
  v_comision_pct numeric;
  v_fondo numeric := 0;
  v_seguro numeric := 0;
  v_comision numeric := 0;
  v_saldo_anual_pct numeric := NULL;
BEGIN
  IF p_remuneracion IS NULL
      OR p_remuneracion < 0
      OR p_remuneracion > 100000000
      OR p_periodo IS NULL
  THEN
    RAISE EXCEPTION 'Remuneracion o periodo invalido';
  END IF;

  v_periodo := date_trunc('month',p_periodo::timestamp)::date;

  IF p_sistema = 'ONP' THEN
    IF p_afp IS NOT NULL OR p_tipo_comision IS NOT NULL THEN
      RAISE EXCEPTION 'ONP no admite AFP ni tipo de comision';
    END IF;
    v_aporte_pct := public.obtener_tasa_pension_aprobada(
      'ONP_TASA','GENERAL',v_periodo
    );
    IF v_aporte_pct IS NULL THEN
      RAISE EXCEPTION 'Tasa ONP no aprobada para %',v_periodo;
    END IF;
    v_fondo := round(p_remuneracion * v_aporte_pct / 100,2);

  ELSIF p_sistema = 'AFP' THEN
    IF p_afp IS NULL OR p_afp NOT IN
       ('HABITAT','INTEGRA','PRIMA','PROFUTURO')
       OR p_tipo_comision IS NULL
       OR p_tipo_comision NOT IN ('FLUJO','SALDO') THEN
      RAISE EXCEPTION 'AFP o tipo de comision invalidos';
    END IF;

    v_aporte_pct := public.obtener_tasa_pension_aprobada(
      'AFP_APORTE','GENERAL',v_periodo
    );
    v_prima_pct := public.obtener_tasa_pension_aprobada(
      'AFP_PRIMA','GENERAL',v_periodo
    );
    v_tope := public.obtener_tasa_pension_aprobada(
      'AFP_TOPE_SEGURO','GENERAL',v_periodo
    );

    IF v_aporte_pct IS NULL OR v_prima_pct IS NULL OR v_tope IS NULL THEN
      RAISE EXCEPTION 'Parametros AFP generales no aprobados para %',v_periodo;
    END IF;

    v_fondo := round(p_remuneracion*v_aporte_pct/100,2);
    v_seguro := round(least(p_remuneracion,v_tope)*v_prima_pct/100,2);

    IF p_tipo_comision = 'FLUJO' THEN
      v_comision_pct := public.obtener_tasa_pension_aprobada(
        'AFP_COMISION_FLUJO',p_afp,v_periodo
      );
      IF v_comision_pct IS NULL THEN
        RAISE EXCEPTION 'Comision de flujo no aprobada para %',p_afp;
      END IF;
      v_comision := round(p_remuneracion*v_comision_pct/100,2);
    ELSE
      v_saldo_anual_pct := public.obtener_tasa_pension_aprobada(
        'AFP_COMISION_SALDO',p_afp,v_periodo
      );
      IF v_saldo_anual_pct IS NULL THEN
        RAISE EXCEPTION 'Comision anual por saldo no aprobada para %',p_afp;
      END IF;
      -- La comision ANUAL sobre saldo no se descuenta del sueldo.
      v_comision := 0;
    END IF;

  ELSE
    RAISE EXCEPTION 'Sistema pensionario invalido o sin asignar';
  END IF;

  RETURN QUERY SELECT
    v_fondo,
    v_seguro,
    v_comision,
    round(v_fondo+v_seguro+v_comision,2),
    round(p_remuneracion-v_fondo-v_seguro-v_comision,2),
    v_saldo_anual_pct;
END;
$$;

REVOKE ALL ON FUNCTION public.calcular_pension_periodo(numeric,date,text,text,text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.calcular_pension_periodo(numeric,date,text,text,text)
  TO authenticated;
