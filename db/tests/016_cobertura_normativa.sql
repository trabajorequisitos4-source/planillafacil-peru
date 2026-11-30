-- Cobertura documental de 5 conceptos x 6 bases.
-- Prueba reversible; no modifica la matriz legal ni las planillas.
BEGIN;
SELECT set_config('request.jwt.claim.sub',
 (SELECT id_usuario::text FROM public.entornos_demo LIMIT 1),true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE n integer; pendientes integer; revisadas integer; habilitadas integer;
BEGIN
 SELECT count(*),count(*) FILTER(WHERE m.pendientes>0),
 count(*) FILTER(WHERE m.tiene_evidencia_revisada),
 count(*) FILTER(WHERE m.habilitado_para_calculo)
 INTO n,pendientes,revisadas,habilitadas
 FROM public.matriz_cobertura_evidencias_demo('2026-11-01') m;
 IF n<>30 OR pendientes<>0 OR revisadas<>0 OR habilitadas<>0 THEN
  RAISE EXCEPTION 'QA_FAIL: 30 celdas, 0 expedientes, 0 aprobaciones esperadas';
 END IF;
END $$;
RESET ROLE;
ROLLBACK;

SELECT set_config('request.jwt.claim.sub',
 (SELECT id::text FROM auth.users
 WHERE lower(email)='josefh.patri@gmail.com'),true);
SET ROLE authenticated;
DO $$
BEGIN
 BEGIN
  PERFORM 1 FROM public.matriz_cobertura_evidencias_demo('2026-11-01');
  RAISE EXCEPTION 'QA_FAIL: acceso entre demos';
 EXCEPTION WHEN OTHERS THEN
  IF SQLERRM LIKE 'QA_FAIL:%' THEN RAISE; END IF;
  IF SQLERRM NOT LIKE '%Demo no disponible%' THEN RAISE; END IF;
 END;
END $$;
RESET ROLE;
SELECT has_function_privilege('anon',
 'public.matriz_cobertura_evidencias_demo(date)','EXECUTE') AS anon_consulta,
 (SELECT count(*) FROM public.demo_planillas) AS planillas_preservadas;
