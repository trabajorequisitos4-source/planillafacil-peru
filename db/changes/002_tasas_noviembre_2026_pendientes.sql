-- Datos oficiales de devengue NOVIEMBRE 2026 para revision humana.
-- NO aprobar automaticamente. No modificar versiones previas.
-- Ejecutado inicialmente en proyecto Supabase PlanillaFacil el 2026-11-29.
INSERT INTO public.parametros_laborales_versiones
(codigo,alcance,valor,vigencia_desde,vigencia_hasta,estado,fuente_url,fuente_documento)
VALUES
('ONP_TASA','GENERAL',13.000000,'2026-11-01','2026-12-01','PENDIENTE','https://www.gob.pe/7944','SUNAT ONP 13%'),
('AFP_APORTE','GENERAL',10.000000,'2026-11-01','2026-12-01','PENDIENTE','https://www.sbs.gob.pe/app/spp/empleadores/comisiones_spp/Paginas/comision_prima.aspx','SBS devengue noviembre 2026'),
('AFP_PRIMA','GENERAL',1.370000,'2026-11-01','2026-12-01','PENDIENTE','https://www.sbs.gob.pe/app/spp/empleadores/comisiones_spp/Paginas/comision_prima.aspx','SBS devengue noviembre 2026'),
('AFP_TOPE_SEGURO','GENERAL',12732.700000,'2026-11-01','2026-12-01','PENDIENTE','https://www.sbs.gob.pe/app/spp/empleadores/comisiones_spp/Paginas/comision_prima.aspx','SBS devengue noviembre 2026'),
('AFP_COMISION_FLUJO','HABITAT',1.470000,'2026-11-01','2026-12-01','PENDIENTE','https://www.sbs.gob.pe/app/spp/empleadores/comisiones_spp/Paginas/comision_prima.aspx','SBS devengue noviembre 2026'),
('AFP_COMISION_FLUJO','INTEGRA',1.550000,'2026-11-01','2026-12-01','PENDIENTE','https://www.sbs.gob.pe/app/spp/empleadores/comisiones_spp/Paginas/comision_prima.aspx','SBS devengue noviembre 2026'),
('AFP_COMISION_FLUJO','PRIMA',1.600000,'2026-11-01','2026-12-01','PENDIENTE','https://www.sbs.gob.pe/app/spp/empleadores/comisiones_spp/Paginas/comision_prima.aspx','SBS devengue noviembre 2026'),
('AFP_COMISION_FLUJO','PROFUTURO',1.690000,'2026-11-01','2026-12-01','PENDIENTE','https://www.sbs.gob.pe/app/spp/empleadores/comisiones_spp/Paginas/comision_prima.aspx','SBS devengue noviembre 2026'),
('AFP_COMISION_SALDO','HABITAT',1.250000,'2026-11-01','2026-12-01','PENDIENTE','https://www.sbs.gob.pe/app/spp/empleadores/comisiones_spp/Paginas/comision_prima.aspx','SBS devengue noviembre 2026'),
('AFP_COMISION_SALDO','INTEGRA',0.780000,'2026-11-01','2026-12-01','PENDIENTE','https://www.sbs.gob.pe/app/spp/empleadores/comisiones_spp/Paginas/comision_prima.aspx','SBS devengue noviembre 2026'),
('AFP_COMISION_SALDO','PRIMA',1.250000,'2026-11-01','2026-12-01','PENDIENTE','https://www.sbs.gob.pe/app/spp/empleadores/comisiones_spp/Paginas/comision_prima.aspx','SBS devengue noviembre 2026'),
('AFP_COMISION_SALDO','PROFUTURO',0.680000,'2026-11-01','2026-12-01','PENDIENTE','https://www.sbs.gob.pe/app/spp/empleadores/comisiones_spp/Paginas/comision_prima.aspx','SBS devengue noviembre 2026')
ON CONFLICT (codigo,alcance,vigencia_desde) DO NOTHING;
