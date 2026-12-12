-- QA no destructiva: reglas laborales no verificadas y sin solapamientos.
BEGIN;
SELECT set_config('request.jwt.claim.sub',
 (SELECT id_usuario::text FROM public.entornos_demo LIMIT 1),true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE n integer; n_activos integer;
BEGIN
 SELECT count(*),count(*) FILTER (WHERE habilitado_para_calculo)
 INTO n,n_activos
 FROM public.matriz_conceptos_laborales_demo(DATE '2026-11-01');
 IF n<>5 OR n_activos<>0 THEN
  RAISE EXCEPTION 'QA_FAIL: catalogo incompleto o activado: % / %',n,n_activos;
 END IF;
 IF EXISTS(
  SELECT 1 FROM public.matriz_conceptos_laborales_demo(DATE '2026-11-01')
  WHERE afecta_onp IS NOT NULL OR afecta_afp IS NOT NULL
  OR afecta_essalud IS NOT NULL OR afecta_renta_quinta IS NOT NULL
  OR afecta_cts IS NOT NULL OR afecta_gratificaciones IS NOT NULL
 ) THEN
  RAISE EXCEPTION 'QA_FAIL: alguna base sin validar tiene clasificación';
 END IF;
 IF has_table_privilege('authenticated','public.conceptos_laborales_reglas_demo','INSERT')
 OR has_table_privilege('authenticated','public.conceptos_laborales_reglas_demo','UPDATE') THEN
  RAISE EXCEPTION 'QA_FAIL: reglas editables desde cliente';
 END IF;
END $$;
RESET ROLE;

DO $$
BEGIN
 BEGIN
  INSERT INTO public.conceptos_laborales_reglas_demo(
   codigo,vigente_desde,fundamento_url,criterio)
  VALUES(
   'SUELDO_BASE',DATE '2026-11-15',
   'https://orientacion.sunat.gob.pe/04-conceptos-afectos-essalud',
   'Prueba transaccional de exclusión de vigencias');
  RAISE EXCEPTION 'QA_FAIL: permitio superponer periodos';
 EXCEPTION WHEN exclusion_violation THEN NULL;
 END;
 BEGIN
  UPDATE public.conceptos_laborales_reglas_demo
  SET afecta_onp=true WHERE codigo='SUELDO_BASE';
  RAISE EXCEPTION 'QA_FAIL: permitio asignar base sin aprobación';
 EXCEPTION WHEN check_violation THEN NULL;
 END;
END $$;
ROLLBACK;
SELECT
(SELECT count(*) FROM public.demo_planillas) AS planillas_conservadas,
has_function_privilege('anon','public.matriz_conceptos_laborales_demo(date)','EXECUTE')
 AS acceso_anonimo;
