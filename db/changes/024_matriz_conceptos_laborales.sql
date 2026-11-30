-- Clasificación legal versionada por concepto; borradores NO afectan planillas.
CREATE TABLE public.catalogo_conceptos_laborales_demo (
 codigo text PRIMARY KEY CHECK(codigo ~ '^[A-Z][A-Z0-9_]{2,39}$'),
 nombre text NOT NULL,
 categoria text NOT NULL CHECK(categoria IN ('REMUNERACION','CONDICION_TRABAJO','GRATIFICACION','OTRO')),
 descripcion text NOT NULL DEFAULT ''
);
ALTER TABLE public.catalogo_conceptos_laborales_demo ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.catalogo_conceptos_laborales_demo FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.catalogo_conceptos_laborales_demo TO authenticated;
CREATE POLICY catalogo_laboral_lectura ON public.catalogo_conceptos_laborales_demo
 FOR SELECT TO authenticated USING((SELECT auth.uid()) IS NOT NULL);

CREATE TABLE public.conceptos_laborales_reglas_demo (
 id_regla uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 codigo text NOT NULL REFERENCES public.catalogo_conceptos_laborales_demo(codigo),
 vigente_desde date NOT NULL,
 vigente_hasta date,
 estado text NOT NULL DEFAULT 'PENDIENTE_VALIDACION'
  CHECK(estado='PENDIENTE_VALIDACION'),
 afecta_onp boolean,
 afecta_afp boolean,
 afecta_essalud boolean,
 afecta_renta_quinta boolean,
 afecta_cts boolean,
 afecta_gratificaciones boolean,
 fundamento_url text NOT NULL CHECK(fundamento_url LIKE 'https://%'),
 criterio text NOT NULL CHECK(length(criterio) BETWEEN 10 AND 2000),
 creado_en timestamptz NOT NULL DEFAULT now(),
 CONSTRAINT reglas_laborales_fechas CHECK(vigente_hasta IS NULL OR vigente_hasta>vigente_desde),
 CONSTRAINT reglas_no_publicables CHECK(
 afecta_onp IS NULL AND afecta_afp IS NULL AND afecta_essalud IS NULL
 AND afecta_renta_quinta IS NULL AND afecta_cts IS NULL
 AND afecta_gratificaciones IS NULL)
);
ALTER TABLE public.conceptos_laborales_reglas_demo
 ADD CONSTRAINT reglas_laborales_no_superposicion
 EXCLUDE USING gist(
 codigo WITH =,
 daterange(vigente_desde,coalesce(vigente_hasta,'infinity'::date),'[)') WITH &&
 );
ALTER TABLE public.conceptos_laborales_reglas_demo ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.conceptos_laborales_reglas_demo FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.conceptos_laborales_reglas_demo TO authenticated;
CREATE POLICY reglas_laborales_lectura ON public.conceptos_laborales_reglas_demo
 FOR SELECT TO authenticated USING((SELECT auth.uid()) IS NOT NULL);

INSERT INTO public.catalogo_conceptos_laborales_demo(codigo,nombre,categoria,descripcion)
VALUES
 ('SUELDO_BASE','Sueldo básico','REMUNERACION','Retribución mensual pactada; el tratamiento depende del régimen.'),
 ('ASIGNACION_FAMILIAR','Asignación familiar','REMUNERACION','Condicionada a requisitos y al régimen laboral aplicable.'),
 ('HORAS_EXTRAS','Trabajo en sobretiempo','REMUNERACION','Depende de horas acreditadas, recargos y circunstancias.'),
 ('MOVILIDAD_CONDICIONADA','Movilidad vinculada al trabajo','CONDICION_TRABAJO','Su naturaleza depende de razonabilidad y destino efectivo del pago.'),
 ('GRATIFICACION_EXTRAORDINARIA','Gratificación extraordinaria','GRATIFICACION','Exige evaluar ocasionalidad, liberalidad y causa concreta.');

INSERT INTO public.conceptos_laborales_reglas_demo(
 codigo,vigente_desde,fundamento_url,criterio)
VALUES
 ('SUELDO_BASE',DATE '2026-11-01',
 'https://orientacion.sunat.gob.pe/05-base-imponible-y-conceptos-afectos-aporte-essalud',
 'Referencia SUNAT sobre carácter remunerativo y base EsSalud. Falta validación separada de ONP, AFP, renta quinta, CTS, gratificaciones y régimen.'),
 ('ASIGNACION_FAMILIAR',DATE '2026-11-01',
 'https://orientacion.sunat.gob.pe/04-conceptos-afectos-essalud',
 'SUNAT enumera asignación familiar en base EsSalud; los requisitos legales y el tratamiento de otras bases aún no se aprueban en el motor.'),
 ('HORAS_EXTRAS',DATE '2026-11-01',
 'https://orientacion.sunat.gob.pe/05-base-imponible-y-conceptos-afectos-aporte-essalud',
 'SUNAT menciona horas extras en conceptos afectos a EsSalud. Se requiere cálculo de jornada, régimen y demás bases antes de activar.'),
 ('MOVILIDAD_CONDICIONADA',DATE '2026-11-01',
 'https://orientacion.sunat.gob.pe/06-conceptos-no-afectos-al-aporte-essalud',
 'La movilidad puede ser condición de trabajo solo si cumple requisitos. No clasificar automáticamente ni asumir que toda movilidad es no remunerativa.'),
 ('GRATIFICACION_EXTRAORDINARIA',DATE '2026-11-01',
 'https://orientacion.sunat.gob.pe/10-conceptos-no-afectos-essalud',
 'La calificación depende de excepcionalidad y causa; se debe distinguir de gratificación legal u ordinaria y validar cada base.');

CREATE OR REPLACE FUNCTION public.matriz_conceptos_laborales_demo(p_periodo date)
RETURNS TABLE(
 codigo text,nombre text,categoria text,estado text,
 vigente_desde date,vigente_hasta date,
 afecta_onp boolean,afecta_afp boolean,afecta_essalud boolean,
 afecta_renta_quinta boolean,afecta_cts boolean,afecta_gratificaciones boolean,
 fundamento_url text,criterio text,habilitado_para_calculo boolean)
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF (SELECT auth.uid()) IS NULL THEN RAISE EXCEPTION 'Debe iniciar sesión'; END IF;
 IF p_periodo IS NULL OR extract(day from p_periodo)<>1 THEN
  RAISE EXCEPTION 'Periodo inválido'; END IF;
 RETURN QUERY
 SELECT c.codigo,c.nombre,c.categoria,r.estado,r.vigente_desde,r.vigente_hasta,
 r.afecta_onp,r.afecta_afp,r.afecta_essalud,r.afecta_renta_quinta,
 r.afecta_cts,r.afecta_gratificaciones,r.fundamento_url,r.criterio,
 false
 FROM public.catalogo_conceptos_laborales_demo c
 JOIN public.conceptos_laborales_reglas_demo r ON r.codigo=c.codigo
 WHERE r.vigente_desde<=p_periodo
 AND (r.vigente_hasta IS NULL OR r.vigente_hasta>p_periodo)
 ORDER BY c.codigo;
END;
$$;
REVOKE ALL ON FUNCTION public.matriz_conceptos_laborales_demo(date)
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.matriz_conceptos_laborales_demo(date)
 TO authenticated;
