-- Prueba no destructiva: copia inmutable, historial y aislamiento de escenarios.
BEGIN;
SELECT set_config('request.jwt.claim.sub',
 (SELECT id_usuario::text FROM public.entornos_demo LIMIT 1),true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE v_id uuid; v record; w uuid; v_ajuste uuid; base record; ahora record;
BEGIN
 SELECT count(*) personas,sum(sueldo_base) sueldo,
  sum(descuento_pension) pension,sum(ingresos_referenciales) ingresos,
  sum(descuentos_referenciales) reducciones,sum(neto_escenario) neto
 INTO base FROM public.simular_escenario_conceptos_demo('2026-11-01');

 v_id:=public.guardar_captura_escenario_demo('2026-11-01','Prueba reversible');
 SELECT * INTO STRICT v FROM public.demo_escenarios_capturas
 WHERE id_captura=v_id;

 IF v.trabajadores<>base.personas OR v.total_sueldos<>base.sueldo
  OR v.total_pensiones<>base.pension OR
  v.total_ingresos_referenciales<>base.ingresos
  OR v.total_reducciones_referenciales<>base.reducciones
  OR v.total_neto_referencial<>base.neto
  OR length(v.digest_sha256)<>64 THEN
  RAISE EXCEPTION 'Captura no coincide con el cálculo actual';
 END IF;

 SELECT id_trabajador INTO STRICT w FROM public.demo_trabajadores
 WHERE nombres='CARLOS' AND apellidos='RAMIREZ';
 v_ajuste:=public.crear_ajuste_simulacion_demo(
 w,'2026-11-01','EXTRA_DEMO',80,'Prueba reversible');
 SELECT sum(neto_escenario) neto INTO ahora
 FROM public.simular_escenario_conceptos_demo('2026-11-01');

 IF ahora.neto<>base.neto+80 OR
  (SELECT total_neto_referencial FROM public.demo_escenarios_capturas
   WHERE id_captura=v_id)<>base.neto THEN
  RAISE EXCEPTION 'La captura guardada cambió tras nuevo ajuste';
 END IF;
END $$;
RESET ROLE;
-- Comprobar inmutabilidad aun con rol de administración SQL, no solo con RLS.
DO $$
DECLARE id uuid;
BEGIN
 SELECT id_captura INTO STRICT id FROM public.demo_escenarios_capturas
 WHERE etiqueta='Prueba reversible' LIMIT 1;
 BEGIN
  UPDATE public.demo_escenarios_capturas SET etiqueta='Intento de edición'
   WHERE id_captura=id;
  RAISE EXCEPTION 'QA_FAIL: UPDATE privilegiado cambió captura';
 EXCEPTION WHEN OTHERS THEN
  IF SQLERRM LIKE 'QA_FAIL:%' THEN RAISE; END IF;
  IF SQLERRM NOT LIKE '%inmutable%' THEN RAISE; END IF;
 END;
END $$;
ROLLBACK;
SELECT
 (SELECT count(*) FROM public.demo_escenarios_capturas) capturas_existentes,
 (SELECT count(*) FROM public.demo_planillas) planillas_conservadas;
