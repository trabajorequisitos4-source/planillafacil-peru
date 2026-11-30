-- Evidencia interna de controles de calidad. No es una boleta ni cierre de nómina.
CREATE TABLE public.demo_control_calidad_capturas (
 id_captura uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 id_demo uuid NOT NULL REFERENCES public.entornos_demo(id_demo),
 periodo date NOT NULL CHECK(extract(day FROM periodo)=1),
 etiqueta text NOT NULL CHECK(length(btrim(etiqueta)) BETWEEN 3 AND 120),
 resultados jsonb NOT NULL CHECK(jsonb_typeof(resultados)='array'
   AND jsonb_array_length(resultados)=10),
 cantidad_bloqueos integer NOT NULL CHECK(cantidad_bloqueos BETWEEN 1 AND 10),
 hash_sha256 text NOT NULL CHECK(hash_sha256 ~ '^[0-9a-f]{64}$'),
 creado_por uuid NOT NULL REFERENCES auth.users(id),
 creado_en timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX control_calidad_capturas_demo_periodo
 ON public.demo_control_calidad_capturas(id_demo,periodo,creado_en DESC);
ALTER TABLE public.demo_control_calidad_capturas ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.demo_control_calidad_capturas FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.demo_control_calidad_capturas TO authenticated;
CREATE POLICY control_calidad_capturas_owner_lee
 ON public.demo_control_calidad_capturas FOR SELECT TO authenticated
 USING(EXISTS(SELECT 1 FROM public.entornos_demo d
 WHERE d.id_demo=demo_control_calidad_capturas.id_demo
 AND d.id_usuario=(SELECT auth.uid())));

CREATE OR REPLACE FUNCTION public.bloquear_edicion_control_calidad()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 RAISE EXCEPTION 'Captura de control de calidad inmutable';
END;
$$;
REVOKE ALL ON FUNCTION public.bloquear_edicion_control_calidad()
FROM PUBLIC,anon,authenticated;
CREATE TRIGGER control_calidad_captura_no_editar
 BEFORE UPDATE OR DELETE ON public.demo_control_calidad_capturas
 FOR EACH ROW EXECUTE FUNCTION public.bloquear_edicion_control_calidad();

CREATE OR REPLACE FUNCTION public.guardar_control_calidad_demo(
 p_periodo date,p_etiqueta text
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_usuario uuid:=(SELECT auth.uid());v_demo uuid;
 v_json jsonb;v_cantidad integer;v_bloqueos integer;
 v_id uuid;v_hash text;
BEGIN
 IF v_usuario IS NULL OR p_periodo IS NULL OR extract(day FROM p_periodo)<>1
 OR p_etiqueta IS NULL OR length(btrim(p_etiqueta)) NOT BETWEEN 3 AND 120 THEN
  RAISE EXCEPTION 'Periodo o etiqueta inválidos';
 END IF;
 SELECT d.id_demo INTO v_demo FROM public.entornos_demo d
 WHERE d.id_usuario=v_usuario AND d.fecha_inicio<=now()
 AND d.fecha_vencimiento>now() FOR UPDATE;
 IF v_demo IS NULL THEN RAISE EXCEPTION 'Demo no disponible'; END IF;
 IF (SELECT count(*) FROM public.demo_control_calidad_capturas c
  WHERE c.id_demo=v_demo AND c.periodo=p_periodo)>=20 THEN
  RAISE EXCEPTION 'Límite de 20 capturas de control por periodo';
 END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY r.grupo,r.codigo),'[]'::jsonb),
  count(*)::integer,
  count(*) FILTER(WHERE r.bloquea_emision)::integer
 INTO v_json,v_cantidad,v_bloqueos
 FROM public.control_calidad_planilla_demo(p_periodo) r;
 IF v_cantidad<>10 OR v_bloqueos<1 THEN
  RAISE EXCEPTION 'Controles incompletos; no se guardará una captura engañosa';
 END IF;
 v_hash:=encode(sha256(convert_to(v_json::text,'UTF8')),'hex');
 INSERT INTO public.demo_control_calidad_capturas
 (id_demo,periodo,etiqueta,resultados,cantidad_bloqueos,hash_sha256,creado_por)
 VALUES(v_demo,p_periodo,btrim(p_etiqueta),v_json,v_bloqueos,v_hash,v_usuario)
 RETURNING id_captura INTO v_id;
 RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.guardar_control_calidad_demo(date,text)
FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.guardar_control_calidad_demo(date,text)
TO authenticated;
