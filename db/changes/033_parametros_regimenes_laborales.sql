-- Sprint motor legal: parámetros verificables, perfiles explícitos y borradores NO liquidables.
CREATE TABLE public.demo_parametros_legales_referencia (
 codigo text NOT NULL,
 vigente_desde date NOT NULL,
 vigente_hasta date NOT NULL,
 valor numeric(14,4) NOT NULL CHECK(valor>=0),
 unidad text NOT NULL,
 fuente_url text NOT NULL CHECK(fuente_url LIKE 'https://%'),
 descripcion text NOT NULL,
 PRIMARY KEY(codigo,vigente_desde),
 CONSTRAINT fecha_parametro CHECK(vigente_hasta>vigente_desde)
);
ALTER TABLE public.demo_parametros_legales_referencia ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.demo_parametros_legales_referencia FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.demo_parametros_legales_referencia TO authenticated;
CREATE POLICY parametros_referencia_lectura ON public.demo_parametros_legales_referencia
 FOR SELECT TO authenticated USING((SELECT auth.uid()) IS NOT NULL);
ALTER TABLE public.demo_parametros_legales_referencia ADD CONSTRAINT referencia_no_solapar
 EXCLUDE USING gist(codigo WITH =, daterange(vigente_desde,vigente_hasta,'[)') WITH &&);

INSERT INTO public.demo_parametros_legales_referencia
(codigo,vigente_desde,vigente_hasta,valor,unidad,fuente_url,descripcion)
VALUES
('RMV','2026-10-01','2027-01-01',1230,'PEN',
 'https://www.elperuano.pe/noticia/305879-desde-hoy-rige-la-nueva-rmv-sueldo-minimo-sube-a-s-1230-y-cambia-otros-conceptos-laborales',
 'Referencia RMV desde 01/10/2026. Límite técnico 31/12/2026 para evitar asumir futura vigencia.'),
('UIT','2026-01-01','2027-01-01',5500,'PEN',
 'https://www.gob.pe/institucion/mef/noticias/1314665-mef-establece-en-s-5500-el-valor-de-la-uit-para-el-ano-2026',
 'Valor UIT 2026'),
('ESSALUD_TASA','2026-10-01','2027-01-01',0.09,'FRACCION',
 'https://orientacion.sunat.gob.pe/07-tasa-y-calculo-del-aporte-al-essalud',
 'Referencia general 9% a cargo del empleador; requiere régimen y base verificadas.'),
('ASIGNACION_FAMILIAR_FRACCION','2026-10-01','2027-01-01',0.10,'FRACCION',
 'https://www.gob.pe/institucion/mtpe/normas-legales/3958837-003-2023-tr',
 '10% de la RMV sujeto a acreditar derecho y régimen.'),
('HORA_EXTRA_1_2','2026-10-01','2027-01-01',0.25,'RECARGO',
 'https://www.gob.pe/institucion/sunafil/noticias/1100081-conoce-las-diferencias-entre-trabajo-forzoso-y-trabajo-en-sobretiempo',
 'Recargo mínimo 25% para primeras dos horas.'),
('HORA_EXTRA_3_MAS','2026-10-01','2027-01-01',0.35,'RECARGO',
 'https://www.gob.pe/institucion/sunafil/noticias/1100081-conoce-las-diferencias-entre-trabajo-forzoso-y-trabajo-en-sobretiempo',
 'Recargo mínimo 35% a partir de tercera hora.');

CREATE TABLE public.demo_perfiles_regimen_laboral (
 id_demo uuid NOT NULL,
 id_trabajador uuid NOT NULL,
 regimen text NOT NULL CHECK(regimen IN ('GENERAL_728','MICRO_REMYPE','PEQUENA_REMYPE','PENDIENTE')),
 regimen_verificado boolean NOT NULL DEFAULT false,
 remype_verificado boolean NOT NULL DEFAULT false,
 jornada_horas numeric(4,2) CHECK(jornada_horas>0 AND jornada_horas<=12),
 asignacion_familiar_acreditada boolean NOT NULL DEFAULT false,
 observaciones text NOT NULL DEFAULT '' CHECK(length(observaciones)<=500),
 actualizado_por uuid NOT NULL REFERENCES auth.users(id),
 actualizado_en timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(id_demo,id_trabajador),
 FOREIGN KEY(id_demo,id_trabajador)
 REFERENCES public.demo_trabajadores(id_demo,id_trabajador),
 CONSTRAINT remype_exige_verificacion CHECK(
  regimen NOT IN('MICRO_REMYPE','PEQUENA_REMYPE')
  OR (NOT regimen_verificado OR remype_verificado)),
 CONSTRAINT pendiente_no_verificado CHECK(regimen<>'PENDIENTE' OR NOT regimen_verificado)
);
ALTER TABLE public.demo_perfiles_regimen_laboral ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.demo_perfiles_regimen_laboral FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.demo_perfiles_regimen_laboral TO authenticated;
CREATE POLICY perfil_laboral_owner_select
ON public.demo_perfiles_regimen_laboral FOR SELECT TO authenticated USING(
 EXISTS(SELECT 1 FROM public.entornos_demo d
 WHERE d.id_demo=demo_perfiles_regimen_laboral.id_demo AND d.id_usuario=(SELECT auth.uid()))
);

CREATE OR REPLACE FUNCTION public.configurar_perfil_laboral_demo(
 p_id_trabajador uuid,p_regimen text,p_jornada_horas numeric,
 p_asignacion_acreditada boolean,p_remype_verificado boolean,
 p_observaciones text DEFAULT ''
) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_actor uuid:=(SELECT auth.uid());v_demo uuid;
BEGIN
 IF v_actor IS NULL OR p_id_trabajador IS NULL
 OR p_regimen NOT IN('GENERAL_728','MICRO_REMYPE','PEQUENA_REMYPE','PENDIENTE')
 OR p_regimen IS NULL OR p_jornada_horas IS NULL
 OR p_jornada_horas<=0 OR p_jornada_horas>12
 OR p_asignacion_acreditada IS NULL OR p_remype_verificado IS NULL
 OR p_observaciones IS NULL OR length(p_observaciones)>500 THEN
 RAISE EXCEPTION 'Perfil laboral inválido'; END IF;
 SELECT d.id_demo INTO v_demo FROM public.entornos_demo d
 WHERE d.id_usuario=v_actor AND d.fecha_inicio<=now()
 AND d.fecha_vencimiento>now() FOR UPDATE;
 IF v_demo IS NULL OR NOT EXISTS(
  SELECT 1 FROM public.demo_trabajadores t WHERE
  t.id_demo=v_demo AND t.id_trabajador=p_id_trabajador) THEN
  RAISE EXCEPTION 'Trabajador o demo no disponible'; END IF;
 INSERT INTO public.demo_perfiles_regimen_laboral
 (id_demo,id_trabajador,regimen,regimen_verificado,remype_verificado,
 jornada_horas,asignacion_familiar_acreditada,observaciones,actualizado_por)
 VALUES(v_demo,p_id_trabajador,p_regimen,false,p_remype_verificado,
 p_jornada_horas,p_asignacion_acreditada,btrim(p_observaciones),v_actor)
 ON CONFLICT(id_demo,id_trabajador) DO UPDATE SET
 regimen=EXCLUDED.regimen,
 regimen_verificado=false,
 remype_verificado=EXCLUDED.remype_verificado,
 jornada_horas=EXCLUDED.jornada_horas,
 asignacion_familiar_acreditada=EXCLUDED.asignacion_familiar_acreditada,
 observaciones=EXCLUDED.observaciones,
 actualizado_por=v_actor,actualizado_en=now();
 RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.configurar_perfil_laboral_demo(uuid,text,numeric,boolean,boolean,text)
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.configurar_perfil_laboral_demo(uuid,text,numeric,boolean,boolean,text)
 TO authenticated;
