-- Parámetros legales 2027. Los registrados hasta ahora vencieron el 31/12/2026. Reejecutable.
-- UIT 2027: S/ 5,700 (D.S. 325-2026-EF). RMV: S/ 1,230 (D.S. 015-2026-TR) hasta que se publique el decreto
-- del segundo tramo (S/ 1,300); cuando salga, acorte la vigencia de este registro y cree el nuevo valor.
-- Las tasas de AFP y ONP de cada mes se aprueban aparte en /admin/parametros.
BEGIN;
INSERT INTO public.demo_parametros_legales_referencia (codigo, vigente_desde, vigente_hasta, valor, unidad, fuente_url, descripcion)
VALUES
 ('UIT','2027-01-01','2028-01-01',5700,'PEN','https://busquedas.elperuano.pe/dispositivo/NL/2587830-4','Valor UIT 2027, D.S. 325-2026-EF'),
 ('RMV','2027-01-01','2028-01-01',1230,'PEN','https://busquedas.elperuano.pe/dispositivo/EX/2559163-1','RMV del primer tramo, D.S. 015-2026-TR'),
 ('ESSALUD_TASA','2027-01-01','2028-01-01',0.09,'FRACCION','https://orientacion.sunat.gob.pe/07-tasa-y-calculo-del-aporte-al-essalud','Aporte del empleador a EsSalud, 9 %'),
 ('ASIGNACION_FAMILIAR_FRACCION','2027-01-01','2028-01-01',0.10,'FRACCION','https://busquedas.elperuano.pe/dispositivo/EX/2559163-1','Asignación familiar, 10 % de la RMV (Ley 25129)'),
 ('HORA_EXTRA_1_2','2027-01-01','2028-01-01',0.25,'RECARGO','https://www.gob.pe/mtpe','Recargo de las dos primeras horas extra (D.S. 007-2002-TR)'),
 ('HORA_EXTRA_3_MAS','2027-01-01','2028-01-01',0.35,'RECARGO','https://www.gob.pe/mtpe','Recargo desde la tercera hora extra (D.S. 007-2002-TR)')
ON CONFLICT DO NOTHING;
COMMIT;
