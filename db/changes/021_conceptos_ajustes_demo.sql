-- Paso 1/3: catálogo de ajustes de simulación, nunca conceptos fiscales oficiales.
CREATE TABLE public.demo_conceptos_simulacion (
 codigo text PRIMARY KEY,
 nombre text NOT NULL,
 naturaleza text NOT NULL CHECK(naturaleza IN ('INGRESO_REFERENCIAL','DESCUENTO_REFERENCIAL')),
 descripcion text NOT NULL,
 activo boolean NOT NULL DEFAULT true
);
ALTER TABLE public.demo_conceptos_simulacion ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.demo_conceptos_simulacion FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.demo_conceptos_simulacion TO authenticated;
CREATE POLICY conceptos_simulacion_lectura ON public.demo_conceptos_simulacion
FOR SELECT TO authenticated USING ((SELECT auth.uid()) IS NOT NULL);

INSERT INTO public.demo_conceptos_simulacion(codigo,nombre,naturaleza,descripcion)
VALUES
 ('EXTRA_DEMO','Ingreso adicional de prueba','INGRESO_REFERENCIAL',
  'Monto hipotético adicional. No determina base pensionable ni tributaria.'),
 ('AJUSTE_MAS_DEMO','Ajuste positivo de prueba','INGRESO_REFERENCIAL',
  'Incremento educativo de escenario, sin sustento legal.'),
 ('AJUSTE_MENOS_DEMO','Ajuste negativo de prueba','DESCUENTO_REFERENCIAL',
  'Reducción educativa de escenario, NO descuento laboral autorizado.');

CREATE TABLE public.demo_ajustes_simulacion (
 id_ajuste uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 id_demo uuid NOT NULL,
 id_trabajador uuid NOT NULL,
 periodo date NOT NULL CHECK(EXTRACT(DAY FROM periodo)=1),
 codigo text NOT NULL REFERENCES public.demo_conceptos_simulacion(codigo),
 importe numeric(12,2) NOT NULL CHECK(importe>0 AND importe<=100000),
 nota text NOT NULL DEFAULT '' CHECK(length(nota)<=300),
 activo boolean NOT NULL DEFAULT true,
 registrado_por uuid NOT NULL REFERENCES auth.users(id),
 registrado_en timestamptz NOT NULL DEFAULT now(),
 desactivado_por uuid REFERENCES auth.users(id),
 desactivado_en timestamptz,
 CONSTRAINT ajustes_demo_trabajador_fk FOREIGN KEY(id_demo,id_trabajador)
  REFERENCES public.demo_trabajadores(id_demo,id_trabajador),
 CONSTRAINT ajustes_desactivacion_firma CHECK(
  (activo AND desactivado_por IS NULL AND desactivado_en IS NULL)
  OR (NOT activo AND desactivado_por IS NOT NULL AND desactivado_en IS NOT NULL)
 )
);
CREATE INDEX demo_ajustes_simulacion_idx ON public.demo_ajustes_simulacion
(id_demo,periodo,id_trabajador) WHERE activo;
ALTER TABLE public.demo_ajustes_simulacion ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.demo_ajustes_simulacion FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.demo_ajustes_simulacion TO authenticated;
CREATE POLICY ajustes_simulacion_owner_select ON public.demo_ajustes_simulacion
 FOR SELECT TO authenticated
 USING(EXISTS(SELECT 1 FROM public.entornos_demo d
  WHERE d.id_demo=demo_ajustes_simulacion.id_demo AND d.id_usuario=(SELECT auth.uid())));

CREATE TABLE public.demo_ajustes_simulacion_auditoria (
 id_evento bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 id_ajuste uuid NOT NULL REFERENCES public.demo_ajustes_simulacion(id_ajuste),
 id_demo uuid NOT NULL REFERENCES public.entornos_demo(id_demo),
 operacion text NOT NULL CHECK(operacion IN ('CREADO','DESACTIVADO')),
 actor uuid NOT NULL REFERENCES auth.users(id),
 instante timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.demo_ajustes_simulacion_auditoria ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.demo_ajustes_simulacion_auditoria FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.demo_ajustes_simulacion_auditoria TO authenticated;
CREATE POLICY ajustes_auditoria_owner ON public.demo_ajustes_simulacion_auditoria
 FOR SELECT TO authenticated USING(EXISTS(SELECT 1 FROM public.entornos_demo d
  WHERE d.id_demo=demo_ajustes_simulacion_auditoria.id_demo
  AND d.id_usuario=(SELECT auth.uid())));

CREATE OR REPLACE FUNCTION public.crear_ajuste_simulacion_demo(
 p_trabajador uuid,p_periodo date,p_codigo text,p_importe numeric,p_nota text DEFAULT ''
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_usuario uuid:=(SELECT auth.uid());v_demo uuid;v_id uuid;
BEGIN
 IF v_usuario IS NULL OR p_trabajador IS NULL OR p_periodo IS NULL
  OR EXTRACT(DAY FROM p_periodo)<>1 OR p_codigo IS NULL
  OR p_importe IS NULL OR p_importe<=0 OR p_importe>100000
  OR p_importe<>round(p_importe,2)
  OR p_nota IS NULL OR length(p_nota)>300 THEN
  RAISE EXCEPTION 'Datos de ajuste inválidos';
 END IF;
 SELECT d.id_demo INTO v_demo FROM public.entornos_demo d
 WHERE d.id_usuario=v_usuario AND d.fecha_inicio<=now()
 AND d.fecha_vencimiento>now() FOR UPDATE;
 IF v_demo IS NULL THEN RAISE EXCEPTION 'Demo no disponible'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.demo_trabajadores t
  WHERE t.id_demo=v_demo AND t.id_trabajador=p_trabajador
  AND t.fecha_ingreso<(p_periodo+interval '1 month')::date)
 THEN RAISE EXCEPTION 'Trabajador no elegible para ese periodo'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.demo_conceptos_simulacion c
  WHERE c.codigo=p_codigo AND c.activo)
 THEN RAISE EXCEPTION 'Concepto no disponible'; END IF;
 IF (SELECT count(*) FROM public.demo_ajustes_simulacion a
  WHERE a.id_demo=v_demo AND a.id_trabajador=p_trabajador
   AND a.periodo=p_periodo AND a.activo)>=20 THEN
  RAISE EXCEPTION 'Máximo de veinte ajustes activos por trabajador y mes';
 END IF;
 INSERT INTO public.demo_ajustes_simulacion(
 id_demo,id_trabajador,periodo,codigo,importe,nota,registrado_por)
 VALUES(v_demo,p_trabajador,p_periodo,p_codigo,p_importe,btrim(p_nota),v_usuario)
 RETURNING id_ajuste INTO v_id;
 INSERT INTO public.demo_ajustes_simulacion_auditoria(
 id_ajuste,id_demo,operacion,actor)
 VALUES(v_id,v_demo,'CREADO',v_usuario);
 RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.crear_ajuste_simulacion_demo(uuid,date,text,numeric,text)
FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.crear_ajuste_simulacion_demo(uuid,date,text,numeric,text)
TO authenticated;

CREATE OR REPLACE FUNCTION public.desactivar_ajuste_simulacion_demo(p_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_usuario uuid:=(SELECT auth.uid());v_demo uuid;v_ajuste uuid;
BEGIN
 IF v_usuario IS NULL OR p_id IS NULL THEN RAISE EXCEPTION 'Datos inválidos'; END IF;
 SELECT d.id_demo INTO v_demo FROM public.entornos_demo d
 WHERE d.id_usuario=v_usuario AND d.fecha_inicio<=now()
 AND d.fecha_vencimiento>now() FOR UPDATE;
 IF v_demo IS NULL THEN RAISE EXCEPTION 'Demo no disponible'; END IF;
 UPDATE public.demo_ajustes_simulacion a
 SET activo=false,desactivado_por=v_usuario,desactivado_en=now()
 WHERE a.id_ajuste=p_id AND a.id_demo=v_demo AND a.activo
 RETURNING a.id_ajuste INTO v_ajuste;
 IF v_ajuste IS NULL THEN RAISE EXCEPTION 'Ajuste ajeno, inactivo o inexistente'; END IF;
 INSERT INTO public.demo_ajustes_simulacion_auditoria(id_ajuste,id_demo,operacion,actor)
 VALUES(v_ajuste,v_demo,'DESACTIVADO',v_usuario);
 RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.desactivar_ajuste_simulacion_demo(uuid)
FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.desactivar_ajuste_simulacion_demo(uuid) TO authenticated;
