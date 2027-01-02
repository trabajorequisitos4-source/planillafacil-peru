-- Tasas de devengue ENERO 2027 para revisión humana (quedan PENDIENTE; se aprueban en /admin/parametros).
-- Verificadas en la SBS el 2027-01-01. Falta AFP_TOPE_SEGURO (remuneración máxima asegurable del trimestre):
-- mientras no se registre, las planillas con trabajadores en AFP no calculan; las de ONP sí.
INSERT INTO public.parametros_laborales_versiones
(codigo,alcance,valor,vigencia_desde,vigencia_hasta,estado,fuente_url,fuente_documento)
VALUES
('ONP_TASA','GENERAL',13.000000,'2027-01-01','2027-02-01','PENDIENTE','https://www.gob.pe/7944','SUNAT ONP 13%'),
('AFP_APORTE','GENERAL',10,'2027-01-01','2027-02-01','PENDIENTE','https://www.sbs.gob.pe/app/spp/empleadores/comisiones_spp/Paginas/comision_prima.aspx','SBS devengue enero 2027'),
('AFP_PRIMA','GENERAL',1.12,'2027-01-01','2027-02-01','PENDIENTE','https://www.sbs.gob.pe/app/spp/empleadores/comisiones_spp/Paginas/comision_prima.aspx','SBS devengue enero 2027'),
('AFP_COMISION_FLUJO','HABITAT',1.47,'2027-01-01','2027-02-01','PENDIENTE','https://www.sbs.gob.pe/app/spp/empleadores/comisiones_spp/Paginas/comision_prima.aspx','SBS devengue enero 2027'),
('AFP_COMISION_FLUJO','INTEGRA',1.55,'2027-01-01','2027-02-01','PENDIENTE','https://www.sbs.gob.pe/app/spp/empleadores/comisiones_spp/Paginas/comision_prima.aspx','SBS devengue enero 2027'),
('AFP_COMISION_FLUJO','PRIMA',1.60,'2027-01-01','2027-02-01','PENDIENTE','https://www.sbs.gob.pe/app/spp/empleadores/comisiones_spp/Paginas/comision_prima.aspx','SBS devengue enero 2027'),
('AFP_COMISION_FLUJO','PROFUTURO',1.69,'2027-01-01','2027-02-01','PENDIENTE','https://www.sbs.gob.pe/app/spp/empleadores/comisiones_spp/Paginas/comision_prima.aspx','SBS devengue enero 2027'),
('AFP_COMISION_SALDO','HABITAT',1.25,'2027-01-01','2027-02-01','PENDIENTE','https://www.sbs.gob.pe/app/spp/empleadores/comisiones_spp/Paginas/comision_prima.aspx','SBS devengue enero 2027'),
('AFP_COMISION_SALDO','INTEGRA',0.78,'2027-01-01','2027-02-01','PENDIENTE','https://www.sbs.gob.pe/app/spp/empleadores/comisiones_spp/Paginas/comision_prima.aspx','SBS devengue enero 2027'),
('AFP_COMISION_SALDO','PRIMA',1.25,'2027-01-01','2027-02-01','PENDIENTE','https://www.sbs.gob.pe/app/spp/empleadores/comisiones_spp/Paginas/comision_prima.aspx','SBS devengue enero 2027'),
('AFP_COMISION_SALDO','PROFUTURO',0.68,'2027-01-01','2027-02-01','PENDIENTE','https://www.sbs.gob.pe/app/spp/empleadores/comisiones_spp/Paginas/comision_prima.aspx','SBS devengue enero 2027')
ON CONFLICT (codigo,alcance,vigencia_desde) DO NOTHING;
