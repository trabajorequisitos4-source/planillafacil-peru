-- QA reversible: un sustento privado existente pertenece al entorno A,
-- y debe quedar invisible para la cuenta de la empresa B.
-- Precondición: 1 sustento registrado en el bucket de demostración.
BEGIN;
SET LOCAL ROLE authenticated;
DO $qa$
DECLARE
  n integer;
BEGIN
  PERFORM set_config('request.jwt.claim.sub',
    'd2850bba-0f83-4e32-a295-4ca6bdae9c13',true);
  SELECT count(*) INTO n
  FROM storage.objects
  WHERE bucket_id='sustentos-incidencias-demo';
  IF n<>1 THEN RAISE EXCEPTION 'QA_FAIL: dueño debería ver 1 objeto; vio %',n; END IF;
  PERFORM set_config('request.jwt.claim.sub',
    '423e91af-410a-4270-bd88-9accfbfde645',true);
  SELECT count(*) INTO n
  FROM storage.objects
  WHERE bucket_id='sustentos-incidencias-demo';
  IF n<>0 THEN RAISE EXCEPTION 'QA_FAIL: usuario B vio % sustentos ajenos',n; END IF;
  RAISE NOTICE 'QA_PASS: dueño puede leer su sustento y cuenta B no puede leerlo';
END $qa$;
ROLLBACK;
-- Prueba complementaria HTTP para URLs firmadas sigue pendiente.
