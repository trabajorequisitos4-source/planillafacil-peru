-- QA rollback: valores incoherentes rechazados y ejemplo consistente aceptado.
BEGIN;
DO $qa$
DECLARE
  dt record;
  v_constraint text;
  v_comision numeric := 10;
  n integer;
BEGIN
  SELECT x.id_detalle, x.id_demo, x.remuneracion_bruta INTO dt
  FROM public.demo_planilla_detalle x
  WHERE NOT EXISTS (SELECT 1 FROM public.demo_pension_snapshots s WHERE s.id_detalle=x.id_detalle)
  ORDER BY x.id_detalle LIMIT 1;
  IF NOT FOUND THEN RAISE EXCEPTION 'QA_FAIL: no hay detalle de prueba sin snapshot'; END IF;
  BEGIN
    INSERT INTO public.demo_pension_snapshots
      (id_detalle,id_demo,sistema_pension,aporte_fondo,prima_seguro,comision_sueldo,
       descuento_total,neto_estimado,parametros_aplicados)
    VALUES (dt.id_detalle,dt.id_demo,'ONP',v_comision,0,0,0,dt.remuneracion_bruta,'{}'::jsonb);
    RAISE EXCEPTION 'QA_FAIL: aceptó descuento incoherente';
  EXCEPTION WHEN check_violation THEN
    GET STACKED DIAGNOSTICS v_constraint=CONSTRAINT_NAME;
    IF v_constraint<>'snapshot_descuento_coincide_componentes' THEN RAISE EXCEPTION 'QA_FAIL: falló otra restricción: %',v_constraint; END IF;
  END;
  BEGIN
    INSERT INTO public.demo_pension_snapshots
      (id_detalle,id_demo,sistema_pension,aporte_fondo,prima_seguro,comision_sueldo,
       descuento_total,neto_estimado,parametros_aplicados)
    VALUES (dt.id_detalle,dt.id_demo,'ONP',v_comision,0,0,v_comision,-1,'{}'::jsonb);
    RAISE EXCEPTION 'QA_FAIL: aceptó neto negativo';
  EXCEPTION WHEN check_violation THEN
    GET STACKED DIAGNOSTICS v_constraint=CONSTRAINT_NAME;
    IF v_constraint<>'snapshot_neto_no_negativo' THEN RAISE EXCEPTION 'QA_FAIL: falló otra restricción: %',v_constraint; END IF;
  END;
  INSERT INTO public.demo_pension_snapshots
    (id_detalle,id_demo,sistema_pension,aporte_fondo,prima_seguro,comision_sueldo,
     descuento_total,neto_estimado,parametros_aplicados)
  VALUES (dt.id_detalle,dt.id_demo,'ONP',v_comision,0,0,v_comision,dt.remuneracion_bruta-v_comision,
     '{"periodo":"2026-11-01","versiones":[]}'::jsonb);
  SELECT count(*) INTO n FROM public.demo_pension_snapshots WHERE id_detalle=dt.id_detalle;
  IF n<>1 THEN RAISE EXCEPTION 'QA_FAIL: snapshot válido no se insertó'; END IF;
  RAISE NOTICE 'QA_PASS: inconsistencia y neto negativo rechazados, snapshot válido aceptado, pendiente rollback';
END $qa$;
ROLLBACK;
SELECT count(*) AS snapshots_historicos_intactos FROM public.demo_pension_snapshots;
