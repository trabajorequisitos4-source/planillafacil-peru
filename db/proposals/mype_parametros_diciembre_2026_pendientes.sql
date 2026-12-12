-- Propuesta revisada 05/12/2026. Ejecutar primero en entorno aislado.
-- No cambia ninguna versión existente ni aprueba tasas. El aprobador usa el RPC ya existente.
begin;
insert into public.parametros_laborales_versiones(codigo,alcance,valor,vigencia_desde,vigencia_hasta,estado,fuente_url,fuente_documento)
values
('AFP_APORTE','GENERAL',10,'2026-12-01','2027-01-01','PENDIENTE','https://www.sbs.gob.pe/app/spp/empleadores/comisiones_spp/paginas/comision_prima.aspx','Consulta normativa 05/12/2026'),
('AFP_PRIMA','GENERAL',1.37,'2026-12-01','2027-01-01','PENDIENTE','https://www.sbs.gob.pe/app/spp/empleadores/comisiones_spp/paginas/comision_prima.aspx','Consulta normativa 05/12/2026'),
('AFP_TOPE_SEGURO','GENERAL',12732.7,'2026-12-01','2027-01-01','PENDIENTE','https://www.sbs.gob.pe/app/spp/empleadores/comisiones_spp/paginas/comision_prima.aspx','Consulta normativa 05/12/2026'),
('ONP_TASA','GENERAL',13,'2026-12-01','2027-01-01','PENDIENTE','https://orientacion.sunat.gob.pe/08-tasa-y-calculo-del-aporte-al-snp-onp','Consulta normativa 05/12/2026'),
('AFP_COMISION_FLUJO','HABITAT',1.47,'2026-12-01','2027-01-01','PENDIENTE','https://www.sbs.gob.pe/app/spp/empleadores/comisiones_spp/paginas/comision_prima.aspx','Consulta normativa 05/12/2026'),
('AFP_COMISION_SALDO','HABITAT',1.25,'2026-12-01','2027-01-01','PENDIENTE','https://www.sbs.gob.pe/app/spp/empleadores/comisiones_spp/paginas/comision_prima.aspx','Consulta normativa 05/12/2026'),
('AFP_COMISION_FLUJO','INTEGRA',1.55,'2026-12-01','2027-01-01','PENDIENTE','https://www.sbs.gob.pe/app/spp/empleadores/comisiones_spp/paginas/comision_prima.aspx','Consulta normativa 05/12/2026'),
('AFP_COMISION_SALDO','INTEGRA',0.78,'2026-12-01','2027-01-01','PENDIENTE','https://www.sbs.gob.pe/app/spp/empleadores/comisiones_spp/paginas/comision_prima.aspx','Consulta normativa 05/12/2026'),
('AFP_COMISION_FLUJO','PRIMA',1.6,'2026-12-01','2027-01-01','PENDIENTE','https://www.sbs.gob.pe/app/spp/empleadores/comisiones_spp/paginas/comision_prima.aspx','Consulta normativa 05/12/2026'),
('AFP_COMISION_SALDO','PRIMA',1.25,'2026-12-01','2027-01-01','PENDIENTE','https://www.sbs.gob.pe/app/spp/empleadores/comisiones_spp/paginas/comision_prima.aspx','Consulta normativa 05/12/2026'),
('AFP_COMISION_FLUJO','PROFUTURO',1.69,'2026-12-01','2027-01-01','PENDIENTE','https://www.sbs.gob.pe/app/spp/empleadores/comisiones_spp/paginas/comision_prima.aspx','Consulta normativa 05/12/2026'),
('AFP_COMISION_SALDO','PROFUTURO',0.68,'2026-12-01','2027-01-01','PENDIENTE','https://www.sbs.gob.pe/app/spp/empleadores/comisiones_spp/paginas/comision_prima.aspx','Consulta normativa 05/12/2026')
on conflict (codigo,alcance,vigencia_desde) do nothing;
commit;
