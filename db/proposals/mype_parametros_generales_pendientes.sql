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
('UIT_MYPE','GENERAL',5500,'2026-12-01','2027-01-01','PENDIENTE','https://www.gob.pe/institucion/mef/normas-legales?filter%5Btype%5D=9&sheet=8','DS 301-2025-EF'),
('ESSALUD_MYPE','GENERAL',9,'2026-12-01','2027-01-01','PENDIENTE','https://orientacion.sunat.gob.pe/07-tasa-y-calculo-del-aporte-al-essalud','SUNAT'),
('EXTRA_12_MYPE','GENERAL',25,'2026-12-01','2027-01-01','PENDIENTE','https://www.gob.pe/institucion/sunafil/noticias/1100081-conoce-las-diferencias-entre-trabajo-forzoso-y-trabajo-en-sobretiempo','SUNAFIL'),
('EXTRA_3_MYPE','GENERAL',35,'2026-12-01','2027-01-01','PENDIENTE','https://www.gob.pe/institucion/sunafil/noticias/1100081-conoce-las-diferencias-entre-trabajo-forzoso-y-trabajo-en-sobretiempo','SUNAFIL')
on conflict(codigo,alcance,vigencia_desde) do nothing;
insert into public.parametros_laborales_versiones(codigo,alcance,valor,vigencia_desde,vigencia_hasta,estado,fuente_url,fuente_documento)
values ('ASIG_FAMILIAR_MYPE','GENERAL',10,'2026-12-01','2027-01-01','PENDIENTE','https://www.gob.pe/institucion/mtpe/normas-legales/3958837-003-2023-tr','DS 003-2023-TR') on conflict(codigo,alcance,vigencia_desde) do nothing;
commit;
