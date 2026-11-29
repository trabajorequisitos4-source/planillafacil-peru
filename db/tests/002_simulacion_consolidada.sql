-- Prueba no destructiva, verificar propiedad y agregados.
BEGIN;
SELECT set_config('request.jwt.claim.sub',
 (SELECT id_usuario::text FROM public.entornos_demo LIMIT 1),true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE n integer; bruto numeric; descuento numeric; neto numeric;
BEGIN
  SELECT count(*),sum(remuneracion_bruta),sum(descuento_total),sum(neto_estimado)
  INTO n,bruto,descuento,neto
  FROM public.simular_planilla_pensionaria_demo(DATE '2026-11-01');
  IF n<>6 OR bruto<>13900 OR descuento<>1731.90 OR neto<>12168.10
  THEN RAISE EXCEPTION 'Fallo consolidado: % % % %',n,bruto,descuento,neto; END IF;
END $$;
RESET ROLE;
ROLLBACK;
SELECT 'OK: 6 trabajadores, bruto 13900, descuentos 1731.90, neto 12168.10' AS prueba;
