-- QA reversible: tres RPC privilegiadas no deben modificar trabajadores ajenos.
BEGIN;
SELECT set_config('qa.trabajador_b',
  (SELECT t.id_trabajador::text FROM public.demo_trabajadores t JOIN public.entornos_demo d ON d.id_demo=t.id_demo
    WHERE d.id_usuario='423e91af-410a-4270-bd88-9accfbfde645' ORDER BY t.id_trabajador LIMIT 1),true);
SET LOCAL ROLE authenticated;
DO $qa$
DECLARE
  trabajador_ajeno uuid:=current_setting('qa.trabajador_b')::uuid;
BEGIN
  PERFORM set_config('request.jwt.claim.sub','d2850bba-0f83-4e32-a295-4ca6bdae9c13',true);
  BEGIN
    PERFORM public.registrar_incidencia_asistencia_demo(trabajador_ajeno,'2026-11-30','ASISTENCIA',NULL,'QA no persistir');
    RAISE EXCEPTION 'QA_FAIL: registró asistencia de otra cuenta';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'QA_FAIL:%' THEN RAISE; END IF;
    IF SQLERRM NOT LIKE 'Trabajador fuera del entorno autorizado' THEN RAISE; END IF;
  END;
  BEGIN
    PERFORM public.programar_horario_demo(trabajador_ajeno,1,'2027-01-01',false,NULL,NULL,0);
    RAISE EXCEPTION 'QA_FAIL: configuró horario de otra cuenta';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'QA_FAIL:%' THEN RAISE; END IF;
    IF SQLERRM NOT LIKE 'Trabajador no autorizado' THEN RAISE; END IF;
  END;
  BEGIN
    PERFORM public.crear_ajuste_simulacion_demo(trabajador_ajeno,'2026-11-01','AJUSTE_QA',12.50,'Comprobación que debe fallar');
    RAISE EXCEPTION 'QA_FAIL: creó ajuste de otra cuenta';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'QA_FAIL:%' THEN RAISE; END IF;
    IF SQLERRM NOT LIKE 'Trabajador no elegible para ese periodo' THEN RAISE; END IF;
  END;
  RAISE NOTICE 'QA_PASS: 3 funciones privilegiadas rechazan operaciones ajenas';
END $qa$;
ROLLBACK;
