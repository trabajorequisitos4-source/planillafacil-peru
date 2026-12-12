-- QA matemática (educativa) de parámetros pensionarios aprobados en la base.
-- No compara tasas con fuentes legales externas y NO valida un neto laboral oficial.
BEGIN;
DO $qa$
DECLARE
  v record; n integer:=0;
  afp text; comision text;
BEGIN
  FOR v IN SELECT * FROM public.calcular_pension_periodo(1800,'2026-11-01','ONP',NULL,NULL) LOOP
    IF v.aporte_fondo<>234 OR v.prima_seguro<>0 OR v.comision_sueldo<>0
      OR v.descuento_total<>234 OR v.neto_estimado<>1566 THEN
      RAISE EXCEPTION 'QA_FAIL: suma ONP de referencia inválida';
    END IF;
    n:=n+1;
  END LOOP;

  FOREACH afp IN ARRAY ARRAY['HABITAT','INTEGRA','PRIMA','PROFUTURO'] LOOP
    FOREACH comision IN ARRAY ARRAY['FLUJO','SALDO'] LOOP
      FOR v IN SELECT * FROM public.calcular_pension_periodo(1800,'2026-11-01','AFP',afp,comision) LOOP
        IF v.aporte_fondo<0 OR v.prima_seguro<0 OR v.comision_sueldo<0
          OR v.descuento_total<>round(v.aporte_fondo+v.prima_seguro+v.comision_sueldo,2)
          OR v.neto_estimado<>round(1800-v.descuento_total,2) THEN
          RAISE EXCEPTION 'QA_FAIL: aritmética AFP % %',afp,comision;
        END IF;
        IF comision='SALDO' AND (v.comision_sueldo<>0 OR v.comision_anual_saldo_pct IS NULL) THEN
          RAISE EXCEPTION 'QA_FAIL: comisión anual saldo confundida con descuento mensual';
        END IF;
        IF comision='FLUJO' AND v.comision_anual_saldo_pct IS NOT NULL THEN
          RAISE EXCEPTION 'QA_FAIL: comisión saldo informada para flujo';
        END IF;
        n:=n+1;
      END LOOP;
    END LOOP;
  END LOOP;
  IF n<>9 THEN RAISE EXCEPTION 'QA_FAIL: se esperaban nueve escenarios; recibidos %',n; END IF;

  BEGIN
    PERFORM * FROM public.calcular_pension_periodo(-1,'2026-11-01','ONP',NULL,NULL);
    RAISE EXCEPTION 'QA_FAIL: remuneración negativa aceptada';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'QA_FAIL:%' THEN RAISE; END IF;
    IF SQLERRM NOT LIKE 'Remuneracion o periodo invalido' THEN RAISE; END IF;
  END;
  BEGIN
    PERFORM * FROM public.calcular_pension_periodo(1800,'2026-11-01','AFP','DESCONOCIDA','FLUJO');
    RAISE EXCEPTION 'QA_FAIL: administradora AFP desconocida aceptada';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'QA_FAIL:%' THEN RAISE; END IF;
    IF SQLERRM NOT LIKE 'AFP o tipo de comision invalidos' THEN RAISE; END IF;
  END;
  RAISE NOTICE 'QA_PASS: 9 escenarios de aritmética pensionaria, errores negativos y AFP inválida';
END $qa$;
ROLLBACK;
