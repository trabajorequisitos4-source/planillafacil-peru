-- Pruebas de regresión del motor de escenarios (siempre con ROLLBACK).
BEGIN;
SELECT set_config('request.jwt.claim.sub',
 (SELECT id_usuario::text FROM public.entornos_demo LIMIT 1),true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE w uuid; a uuid; b uuid; v record; n integer;
BEGIN
 SELECT id_trabajador INTO STRICT w
 FROM public.demo_trabajadores
 WHERE nombres='CARLOS' AND apellidos='RAMIREZ';
 SELECT * INTO STRICT v FROM public.simular_escenario_conceptos_demo('2026-11-01')
 WHERE id_trabajador=w;
 IF v.sueldo_base<>1500 OR v.neto_pension_sin_ajustes<>1306.20
 OR v.neto_escenario<>1306.20 THEN
  RAISE EXCEPTION 'Error en base pensionaria %',row_to_json(v);
 END IF;
 a:=public.crear_ajuste_simulacion_demo(w,'2026-11-01','EXTRA_DEMO',125.25,'QA ficticio');
 b:=public.crear_ajuste_simulacion_demo(w,'2026-11-01','AJUSTE_MENOS_DEMO',30.15,'QA ficticio');
 SELECT * INTO STRICT v FROM public.simular_escenario_conceptos_demo('2026-11-01')
 WHERE id_trabajador=w;
 IF v.ingresos_referenciales<>125.25
 OR v.descuentos_referenciales<>30.15
 OR v.neto_escenario<>1401.30
 OR v.neto_pension_sin_ajustes<>1306.20
 OR v.cantidad_ajustes<>2 OR NOT v.requiere_revision THEN
  RAISE EXCEPTION 'Error escenario combinado: %',row_to_json(v);
 END IF;
 PERFORM public.desactivar_ajuste_simulacion_demo(b);
 SELECT * INTO STRICT v FROM public.simular_escenario_conceptos_demo('2026-11-01')
 WHERE id_trabajador=w;
 IF v.neto_escenario<>1431.45 OR v.cantidad_ajustes<>1 THEN
  RAISE EXCEPTION 'Error desactivación';
 END IF;
 SELECT count(*) INTO n FROM public.demo_ajustes_simulacion_auditoria
 WHERE id_ajuste IN(a,b);
 IF n<>3 THEN RAISE EXCEPTION 'Auditoría incompleta'; END IF;
END $$;
RESET ROLE;
ROLLBACK;
SELECT (SELECT count(*) FROM public.demo_ajustes_simulacion) ajustes_persistidos,
 (SELECT count(*) FROM public.demo_planillas) planillas;
