-- Invariantes del resumen para usuarios principiantes.
BEGIN;
SELECT set_config('request.jwt.claim.sub',(SELECT id_usuario::text FROM public.entornos_demo LIMIT 1),true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE v_total integer;v_ajustes integer;v_bad integer;
BEGIN
 SELECT count(*),
 count(*) FILTER(WHERE cantidad_ajustes>0),
 count(*) FILTER(WHERE abs(
   sueldo_base-descuento_pension-neto_pension_sin_ajustes)>0.01)
 INTO v_total,v_ajustes,v_bad
 FROM public.simular_escenario_conceptos_demo(DATE '2026-11-01');
 IF v_total<>6 OR v_bad<>0 THEN
  RAISE EXCEPTION 'QA_FAIL: trabajadores o netos pensionarios incoherentes';
 END IF;
 IF v_ajustes>0 AND NOT EXISTS(
   SELECT 1 FROM public.simular_escenario_conceptos_demo(DATE '2026-11-01')
   WHERE cantidad_ajustes>0
   AND neto_escenario<>neto_pension_sin_ajustes) THEN
  RAISE EXCEPTION 'QA_FAIL: escenario hipotético confundido con neto pensionario';
 END IF;
 IF (SELECT count(*) FROM public.brechas_motor_laboral_demo(DATE '2026-11-01',NULL))<>60 THEN
  RAISE EXCEPTION 'QA_FAIL: faltan comprobaciones por trabajador';
 END IF;
 IF EXISTS(SELECT 1 FROM public.brechas_motor_laboral_demo('2026-11-01',NULL)
   WHERE listo_para_pago) THEN
  RAISE EXCEPTION 'QA_FAIL: asistente habilitó pagos oficiales';
 END IF;
END $$;
RESET ROLE;
ROLLBACK;
SELECT
 (SELECT count(*) FROM public.demo_planillas) planillas_conservadas,
 (SELECT count(*) FROM public.demo_trabajadores) trabajadores_conservados,
 (SELECT count(*) FROM public.demo_perfiles_regimen_laboral) perfiles_existentes;