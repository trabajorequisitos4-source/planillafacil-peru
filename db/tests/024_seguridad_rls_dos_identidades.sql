-- QA DE SEGURIDAD: simula dos identidades para revisar RLS sin cambiar datos.
-- Ejecutar solo con acceso administrativo en una base QA o una transacción aislada.
-- Requiere dos cuentas existentes, al menos una demo con trabajadores y un archivo privado.
-- NO sustituye pruebas HTTP con JWT realmente independientes.
BEGIN;

SELECT set_config('audit.owner', (
  SELECT id_usuario::text FROM public.entornos_demo LIMIT 1
), true);

SELECT set_config('audit.other', (
  SELECT id::text FROM auth.users
  WHERE id <> (SELECT id_usuario FROM public.entornos_demo LIMIT 1)
  ORDER BY id LIMIT 1
), true);

SELECT set_config('audit.worker', (
  SELECT id_trabajador::text FROM public.demo_trabajadores LIMIT 1
), true);

DO $$
BEGIN
  IF current_setting('audit.owner',true) IS NULL
  OR current_setting('audit.other',true) IS NULL
  OR current_setting('audit.worker',true) IS NULL THEN
    RAISE EXCEPTION 'QA_FAIL: faltan identidades o trabajadores';
  END IF;
END $$;

SET LOCAL ROLE authenticated;

DO $$
DECLARE n integer;
BEGIN
  -- Identidad que no posee los datos.
  PERFORM set_config('request.jwt.claim.sub',current_setting('audit.other'),true);
  SELECT count(*) INTO n FROM public.demo_trabajadores;
  IF n<>0 THEN RAISE EXCEPTION 'QA_FAIL: filtra trabajadores'; END IF;
  SELECT count(*) INTO n FROM public.demo_planillas;
  IF n<>0 THEN RAISE EXCEPTION 'QA_FAIL: filtra planillas'; END IF;
  SELECT count(*) INTO n FROM storage.objects WHERE bucket_id='sustentos-incidencias-demo';
  IF n<>0 THEN RAISE EXCEPTION 'QA_FAIL: filtra archivos privados'; END IF;
  BEGIN
    PERFORM public.configurar_perfil_laboral_demo(
      current_setting('audit.worker')::uuid,'PENDIENTE',8,false,false,'solo QA');
    RAISE EXCEPTION 'QA_FAIL: escritura ajena permitida';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE 'QA_FAIL:%' THEN RAISE; END IF;
  END;

  -- La cuenta propietaria conserva acceso.
  PERFORM set_config('request.jwt.claim.sub',current_setting('audit.owner'),true);
  SELECT count(*) INTO n FROM public.demo_trabajadores;
  IF n=0 THEN RAISE EXCEPTION 'QA_FAIL: propietario sin acceso'; END IF;
END $$;

RESET ROLE;
ROLLBACK;

-- Esta sentencia aparece si toda la batería anterior se ejecutó sin errores.
SELECT 'QA_RLS_PASS (solo bajo ejecución íntegra y rollback confirmado)' AS resultado;
