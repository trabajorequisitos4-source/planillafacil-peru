-- Capturas inmutables de escenarios educativos, NO planillas legales.
CREATE TABLE public.demo_escenarios_capturas (
 id_captura uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 id_demo uuid NOT NULL REFERENCES public.entornos_demo(id_demo),
 periodo date NOT NULL CHECK (extract(day FROM periodo)=1),
 etiqueta text NOT NULL CHECK(length(etiqueta) BETWEEN 1 AND 100),
 detalles jsonb NOT NULL CHECK (jsonb_typeof(detalles)='array'),
 trabajadores integer NOT NULL CHECK(trabajadores BETWEEN 1 AND 500),
 total_sueldos numeric(15,2) NOT NULL,
 total_pensiones numeric(15,2) NOT NULL,
 total_ingresos_referenciales numeric(15,2) NOT NULL,
 total_reducciones_referenciales numeric(15,2) NOT NULL,
 total_neto_referencial numeric(15,2) NOT NULL,
 requiere_revision boolean NOT NULL,
 digest_sha256 text NOT NULL CHECK (digest_sha256 ~ '^[0-9a-f]{64}$'),
 creado_por uuid NOT NULL REFERENCES auth.users(id),
 creado_en timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX demo_escenarios_capturas_periodo_idx
 ON public.demo_escenarios_capturas(id_demo,periodo,creado_en DESC);
ALTER TABLE public.demo_escenarios_capturas ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.demo_escenarios_capturas FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.demo_escenarios_capturas TO authenticated;
CREATE POLICY capturas_demo_lectura_propietario
 ON public.demo_escenarios_capturas FOR SELECT TO authenticated
 USING(EXISTS(
  SELECT 1 FROM public.entornos_demo d
  WHERE d.id_demo=demo_escenarios_capturas.id_demo
   AND d.id_usuario=(SELECT auth.uid())
 ));

-- No admite UPDATE/DELETE ordinario; ni siquiera en migraciones accidentales.
CREATE OR REPLACE FUNCTION public.bloquear_modificacion_captura_escenario()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 RAISE EXCEPTION 'Captura de escenario inmutable';
END;
$$;
REVOKE ALL ON FUNCTION public.bloquear_modificacion_captura_escenario()
 FROM PUBLIC,anon,authenticated;
CREATE TRIGGER captura_escenario_inmutable
BEFORE UPDATE OR DELETE ON public.demo_escenarios_capturas
FOR EACH ROW EXECUTE FUNCTION public.bloquear_modificacion_captura_escenario();

CREATE OR REPLACE FUNCTION public.guardar_captura_escenario_demo(
 p_periodo date,p_etiqueta text
)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 v_usuario uuid:=(SELECT auth.uid());
 v_demo uuid;
 v_detalles jsonb;
 v_count integer;
 v_sueldo numeric;
 v_pension numeric;
 v_ingresos numeric;
 v_descuentos numeric;
 v_neto numeric;
 v_alerta boolean;
 v_hash text;
 v_id uuid;
BEGIN
 IF v_usuario IS NULL OR p_periodo IS NULL OR extract(day FROM p_periodo)<>1
  OR p_etiqueta IS NULL OR length(btrim(p_etiqueta)) NOT BETWEEN 1 AND 100
 THEN RAISE EXCEPTION 'Periodo o etiqueta inválida'; END IF;

 SELECT d.id_demo INTO v_demo FROM public.entornos_demo d
 WHERE d.id_usuario=v_usuario AND d.fecha_inicio<=now()
  AND d.fecha_vencimiento>now() FOR UPDATE;
 IF v_demo IS NULL THEN RAISE EXCEPTION 'Demo no disponible'; END IF;

 IF (SELECT count(*) FROM public.demo_escenarios_capturas s
   WHERE s.id_demo=v_demo AND s.periodo=p_periodo)>=20 THEN
  RAISE EXCEPTION 'Límite de veinte capturas por periodo';
 END IF;

 -- La RPC de simulación utiliza auth.uid y valida parámetros pensionarios aprobados.
 WITH resultados AS (
  SELECT * FROM public.simular_escenario_conceptos_demo(p_periodo)
 )
 SELECT
   coalesce(jsonb_agg(to_jsonb(r) ORDER BY r.apellidos,r.nombres,r.id_trabajador),'[]'::jsonb),
   count(*)::integer,
   coalesce(sum(r.sueldo_base),0),
   coalesce(sum(r.descuento_pension),0),
   coalesce(sum(r.ingresos_referenciales),0),
   coalesce(sum(r.descuentos_referenciales),0),
   coalesce(sum(r.neto_escenario),0),
   coalesce(bool_or(r.requiere_revision),false)
 INTO v_detalles,v_count,v_sueldo,v_pension,v_ingresos,v_descuentos,v_neto,v_alerta
 FROM resultados r;

 IF v_count<1 OR v_count>500 THEN RAISE EXCEPTION 'Cantidad inválida de trabajadores'; END IF;
 v_hash:=encode(sha256(convert_to(v_detalles::text,'UTF8')),'hex');

 INSERT INTO public.demo_escenarios_capturas(
 id_demo,periodo,etiqueta,detalles,trabajadores,total_sueldos,
 total_pensiones,total_ingresos_referenciales,
 total_reducciones_referenciales,total_neto_referencial,
 requiere_revision,digest_sha256,creado_por
 ) VALUES (
 v_demo,p_periodo,btrim(p_etiqueta),v_detalles,v_count,v_sueldo,
 v_pension,v_ingresos,v_descuentos,v_neto,v_alerta,v_hash,v_usuario
 ) RETURNING id_captura INTO v_id;

 RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.guardar_captura_escenario_demo(date,text)
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.guardar_captura_escenario_demo(date,text)
 TO authenticated;
