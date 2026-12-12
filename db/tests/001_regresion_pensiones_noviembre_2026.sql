-- Pruebas de regresion de solo lectura: periodo 2026-11.
-- No insertan, actualizan ni eliminan datos.
-- Requieren las 12 tasas APROBADO de noviembre de 2026.
DO $$
DECLARE
  v_onp record;
  v_integra record;
  v_habitat_saldo record;
  v_profuturo record;
  v_tope record;
BEGIN
  SELECT * INTO STRICT v_onp
  FROM public.calcular_pension_periodo(1500,DATE '2026-11-01','ONP');
  IF v_onp.descuento_total <> 195.00 OR v_onp.neto_estimado <> 1305.00 THEN
    RAISE EXCEPTION 'ONP incorrecta';
  END IF;

  SELECT * INTO STRICT v_integra
  FROM public.calcular_pension_periodo(1500,DATE '2026-11-01','AFP','INTEGRA','FLUJO');
  IF v_integra.descuento_total <> 193.80 OR v_integra.neto_estimado <> 1306.20 THEN
    RAISE EXCEPTION 'AFP Integra flujo incorrecta';
  END IF;

  SELECT * INTO STRICT v_habitat_saldo
  FROM public.calcular_pension_periodo(2000,DATE '2026-11-01','AFP','HABITAT','SALDO');
  IF v_habitat_saldo.descuento_total <> 227.40
    OR v_habitat_saldo.comision_sueldo <> 0
    OR v_habitat_saldo.comision_anual_saldo_pct <> 1.25 THEN
    RAISE EXCEPTION 'AFP Habitat saldo incorrecta';
  END IF;

  SELECT * INTO STRICT v_profuturo
  FROM public.calcular_pension_periodo(3000,DATE '2026-11-01','AFP','PROFUTURO','FLUJO');
  IF v_profuturo.descuento_total <> 391.80
    OR v_profuturo.neto_estimado <> 2608.20 THEN
    RAISE EXCEPTION 'AFP Profuturo flujo incorrecta';
  END IF;

  SELECT * INTO STRICT v_tope
  FROM public.calcular_pension_periodo(20000,DATE '2026-11-01','AFP','HABITAT','SALDO');
  IF v_tope.aporte_fondo <> 2000
    OR v_tope.prima_seguro <> 174.44
    OR v_tope.descuento_total <> 2174.44 THEN
    RAISE EXCEPTION 'Tope de seguro AFP incorrecto';
  END IF;

  BEGIN
    PERFORM public.calcular_pension_periodo(1500,DATE '2026-12-01','ONP');
    RAISE EXCEPTION 'La ausencia de tasas no fue bloqueada';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM = 'La ausencia de tasas no fue bloqueada' THEN
      RAISE;
    END IF;
    IF SQLERRM NOT LIKE '%no aprobada%' THEN
      RAISE;
    END IF;
  END;
END $$;
SELECT 'OK: pension ONP, AFP flujo/saldo, tope, mes sin tasas' AS prueba;
