-- QA: iniciar una demostración dos veces NO debe reiniciar los 14 días.
-- Ejecutar en transacción reversible. Usa una cuenta existente de pruebas.
BEGIN;
SELECT set_config('qa.inicio_original',(SELECT fecha_inicio::text FROM public.entornos_demo WHERE id_usuario='423e91af-410a-4270-bd88-9accfbfde645'),true);
SELECT set_config('qa.fin_original',(SELECT fecha_vencimiento::text FROM public.entornos_demo WHERE id_usuario='423e91af-410a-4270-bd88-9accfbfde645'),true);
SET LOCAL ROLE authenticated;
DO $qa$
DECLARE
 i timestamptz; f timestamptz; activa boolean;
 i2 timestamptz; f2 timestamptz;
BEGIN
 PERFORM set_config('request.jwt.claim.sub','423e91af-410a-4270-bd88-9accfbfde645',true);
 SELECT fecha_inicio,fecha_vencimiento,prueba_activa INTO STRICT i,f,activa
 FROM public.iniciar_prueba_gratuita();
 SELECT fecha_inicio,fecha_vencimiento INTO STRICT i2,f2
 FROM public.iniciar_prueba_gratuita();
 IF i IS DISTINCT FROM i2 OR f IS DISTINCT FROM f2 THEN
  RAISE EXCEPTION 'QA_FAIL: reinició vigencia entre llamadas';
 END IF;
 IF i::text IS DISTINCT FROM current_setting('qa.inicio_original')
  OR f::text IS DISTINCT FROM current_setting('qa.fin_original') THEN
  RAISE EXCEPTION 'QA_FAIL: se cambiaron fechas originales';
 END IF;
 IF NOT activa THEN RAISE EXCEPTION 'QA_FAIL: demo QA activa se reporta vencida'; END IF;
 RAISE NOTICE 'QA_PASS: prueba idempotente, fechas intactas';
END $qa$;
ROLLBACK;
