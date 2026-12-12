-- Propuesta, no aplicada a producción. Convención PORCENTAJE = 9, no .09.
begin;
insert into public.parametros_laborales(codigo,nombre,unidad) values
('RMV_MYPE','Remuneración mínima vital','SOLES'),
('UIT_MYPE','Unidad impositiva tributaria','SOLES'),
('ESSALUD_MYPE','Aporte regular EsSalud','PORCENTAJE'),
('EXTRA_12_MYPE','Recargo primeras dos horas diarias','PORCENTAJE'),
('EXTRA_3_MYPE','Recargo horas posteriores','PORCENTAJE'),
('ASIG_FAMILIAR_MYPE','Asignación familiar legal general','PORCENTAJE')
on conflict (codigo) do nothing;
insert into public.parametros_laborales_versiones(codigo,alcance,valor,vigencia_desde,vigencia_hasta,estado,fuente_url,fuente_documento) values
('RMV_MYPE','GENERAL',1230,'2026-12-01','2027-01-01','PENDIENTE','https://elperuano.pe/noticia/305879-desde-hoy-rige-la-nueva-rmv-sueldo-minimo-sube-a-s-1230-y-cambia-otros-conceptos-laborales','DS 015-2026-TR'),
('UIT_MYPE','GENERAL',5500,'2026-12-01','2027-01-01','PENDIENTE','https://www.gob.pe/institucion/mef/noticias/1314665-mef-establece-en-s-5500-el-valor-de-la-uit-para-el-ano-2026','DS 301-2025-EF'),
('ESSALUD_MYPE','GENERAL',9,'2026-12-01','2027-01-01','PENDIENTE','https://orientacion.sunat.gob.pe/07-tasa-y-calculo-del-aporte-al-essalud','SUNAT'),
('EXTRA_12_MYPE','GENERAL',25,'2026-12-01','2027-01-01','PENDIENTE','https://www.gob.pe/institucion/sunafil/noticias/1100081-conoce-las-diferencias-entre-trabajo-forzoso-y-trabajo-en-sobretiempo','SUNAFIL'),
('EXTRA_3_MYPE','GENERAL',35,'2026-12-01','2027-01-01','PENDIENTE','https://www.gob.pe/institucion/sunafil/noticias/1100081-conoce-las-diferencias-entre-trabajo-forzoso-y-trabajo-en-sobretiempo','SUNAFIL')
on conflict(codigo,alcance,vigencia_desde) do nothing;
insert into public.parametros_laborales_versiones(codigo,alcance,valor,vigencia_desde,vigencia_hasta,estado,fuente_url,fuente_documento)
values ('ASIG_FAMILIAR_MYPE','GENERAL',10,'2026-12-01','2027-01-01','PENDIENTE','https://www.gob.pe/institucion/mtpe/normas-legales/3958837-003-2023-tr','DS 003-2023-TR') on conflict(codigo,alcance,vigencia_desde) do nothing;
-- Escala anual en soles (topes acumulados después de deducir); no aprobar automáticamente.
insert into public.parametros_laborales(codigo,nombre,unidad) values
('QUINTA_DEDUCCION','Deducción anual quinta categoría','SOLES'),
('QUINTA_TOPE_1','Tope acumulado de renta neta tramo 1','SOLES'),
('QUINTA_TOPE_2','Tope acumulado de renta neta tramo 2','SOLES'),
('QUINTA_TOPE_3','Tope acumulado de renta neta tramo 3','SOLES'),
('QUINTA_TOPE_4','Tope acumulado de renta neta tramo 4','SOLES'),
('QUINTA_TASA_1','Tasa quinta categoría tramo 1','PORCENTAJE'),
('QUINTA_TASA_2','Tasa quinta categoría tramo 2','PORCENTAJE'),
('QUINTA_TASA_3','Tasa quinta categoría tramo 3','PORCENTAJE'),
('QUINTA_TASA_4','Tasa quinta categoría tramo 4','PORCENTAJE'),
('QUINTA_TASA_5','Tasa quinta categoría tramo 5','PORCENTAJE')
on conflict(codigo) do nothing;
insert into public.parametros_laborales_versiones(codigo,alcance,valor,vigencia_desde,vigencia_hasta,estado,fuente_url,fuente_documento) values
('QUINTA_DEDUCCION','GENERAL',38500,'2026-01-01','2027-01-01','PENDIENTE','https://personas.sunat.gob.pe/trabajador-dependiente/declaracion-pago','LIR arts. 46 y 53; UIT DS 301-2025-EF'),
('QUINTA_TOPE_1','GENERAL',27500,'2026-01-01','2027-01-01','PENDIENTE','https://personas.sunat.gob.pe/trabajador-dependiente/declaracion-pago','LIR arts. 46 y 53; UIT DS 301-2025-EF'),
('QUINTA_TOPE_2','GENERAL',110000,'2026-01-01','2027-01-01','PENDIENTE','https://personas.sunat.gob.pe/trabajador-dependiente/declaracion-pago','LIR arts. 46 y 53; UIT DS 301-2025-EF'),
('QUINTA_TOPE_3','GENERAL',192500,'2026-01-01','2027-01-01','PENDIENTE','https://personas.sunat.gob.pe/trabajador-dependiente/declaracion-pago','LIR arts. 46 y 53; UIT DS 301-2025-EF'),
('QUINTA_TOPE_4','GENERAL',247500,'2026-01-01','2027-01-01','PENDIENTE','https://personas.sunat.gob.pe/trabajador-dependiente/declaracion-pago','LIR arts. 46 y 53; UIT DS 301-2025-EF'),
('QUINTA_TASA_1','GENERAL',8,'2026-01-01','2027-01-01','PENDIENTE','https://personas.sunat.gob.pe/trabajador-dependiente/declaracion-pago','LIR arts. 46 y 53; UIT DS 301-2025-EF'),
('QUINTA_TASA_2','GENERAL',14,'2026-01-01','2027-01-01','PENDIENTE','https://personas.sunat.gob.pe/trabajador-dependiente/declaracion-pago','LIR arts. 46 y 53; UIT DS 301-2025-EF'),
('QUINTA_TASA_3','GENERAL',17,'2026-01-01','2027-01-01','PENDIENTE','https://personas.sunat.gob.pe/trabajador-dependiente/declaracion-pago','LIR arts. 46 y 53; UIT DS 301-2025-EF'),
('QUINTA_TASA_4','GENERAL',20,'2026-01-01','2027-01-01','PENDIENTE','https://personas.sunat.gob.pe/trabajador-dependiente/declaracion-pago','LIR arts. 46 y 53; UIT DS 301-2025-EF'),
('QUINTA_TASA_5','GENERAL',30,'2026-01-01','2027-01-01','PENDIENTE','https://personas.sunat.gob.pe/trabajador-dependiente/declaracion-pago','LIR arts. 46 y 53; UIT DS 301-2025-EF')
on conflict(codigo,alcance,vigencia_desde) do nothing;
commit;
