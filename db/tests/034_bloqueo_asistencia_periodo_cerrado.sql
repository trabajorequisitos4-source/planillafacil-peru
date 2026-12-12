-- QA reversible: no se pueden registrar ni corregir asistencias
-- en un mes con estado CERRADO, ni siquiera mediante RPC privilegiada.
BEGIN;
INSERT INTO public.demo_periodos_asistencia(id_demo,periodo,estado,modificado_por)
SELECT id_demo,'2026-08-01'::date,'CERRADO',
  '423e91af-410a-4270-bd88-9accfbfde645'::uuid
FROM public.entornos_demo
WHERE id_usuario='423e91af-410a-4270-bd88-9accfbfde645'
ON CONFLICT (id_demo,periodo)
DO UPDATE SET estado='CERRADO';
SET LOCAL ROLE authenticated;
DO $qa$
DECLARE
  worker uuid;
BEGIN
  PERFORM set_config('request.jwt.claim.sub','423e91af-410a-4270-bd88-9accfbfde645',true);
  SELECT t.id_trabajador INTO STRICT worker
  FROM public.demo_trabajadores t
  JOIN public.entornos_demo d ON d.id_demo=t.id_demo
  WHERE d.id_usuario='423e91af-410a-4270-bd88-9accfbfde645'
    AND t.fecha_ingreso<'2026-08-01'
  ORDER BY t.fecha_ingreso LIMIT 1;
  BEGIN
    PERFORM public.registrar_incidencia_asistencia_demo(
      worker,'2026-08-03'::date,'ASISTENCIA',NULL,'QA rollback mes cerrado');
    RAISE EXCEPTION 'QA_FAIL: se registró asistencia en mes CERRADO';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'QA_FAIL:%' THEN RAISE; END IF;
    IF SQLERRM NOT LIKE 'Mes de asistencia cerrado:%' THEN
      RAISE EXCEPTION 'QA_FAIL: error inesperado: %',SQLERRM;
    END IF;
  END;
  RAISE NOTICE 'QA_PASS: trigger de cierre impide modificar un mes CERRADO';
END $qa$;
ROLLBACK;
