-- Revisión documental normativa DEMO. Revisar evidencia NO aprueba bases ni habilita cálculos.
CREATE TABLE public.demo_validadores_normativos (
 id_demo uuid NOT NULL REFERENCES public.entornos_demo(id_demo),
 id_usuario uuid NOT NULL REFERENCES auth.users(id),
 asignado_por uuid NOT NULL REFERENCES auth.users(id),
 activo boolean NOT NULL DEFAULT true,
 aceptado_en timestamptz,
 creado_en timestamptz NOT NULL DEFAULT now(),
 actualizado_en timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(id_demo,id_usuario)
);
ALTER TABLE public.demo_validadores_normativos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.demo_validadores_normativos FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.demo_validadores_normativos TO authenticated;
CREATE POLICY validador_normativo_autorizacion
ON public.demo_validadores_normativos FOR SELECT TO authenticated
USING(id_usuario=(SELECT auth.uid()) OR EXISTS(
 SELECT 1 FROM public.entornos_demo d
 WHERE d.id_demo=demo_validadores_normativos.id_demo AND d.id_usuario=(SELECT auth.uid())
));

CREATE TABLE public.demo_expedientes_normativos (
 id_expediente uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 id_demo uuid NOT NULL REFERENCES public.entornos_demo(id_demo),
 id_regla uuid NOT NULL REFERENCES public.conceptos_laborales_reglas_demo(id_regla),
 ambito text NOT NULL CHECK(ambito IN ('ONP','AFP','ESSALUD','RENTA_QUINTA','CTS','GRATIFICACIONES')),
 url_evidencia text NOT NULL CHECK(length(url_evidencia)<=1000 AND url_evidencia ~ '^https://[^[:space:]]+$'),
 resumen text NOT NULL CHECK(length(btrim(resumen)) BETWEEN 30 AND 2000),
 estado text NOT NULL DEFAULT 'PENDIENTE_REVISION'
 CHECK(estado IN ('PENDIENTE_REVISION','EVIDENCIA_REVISADA','OBSERVADA','DESCARTADA')),
 creado_por uuid NOT NULL REFERENCES auth.users(id),
 revisado_por uuid REFERENCES auth.users(id),
 revisado_en timestamptz,
 comentario_revision text NOT NULL DEFAULT '' CHECK(length(comentario_revision)<=1000),
 creado_en timestamptz NOT NULL DEFAULT now(),
 CONSTRAINT expediente_normativo_firma CHECK(
   (estado='PENDIENTE_REVISION' AND revisado_por IS NULL AND revisado_en IS NULL)
   OR (estado<>'PENDIENTE_REVISION' AND revisado_por IS NOT NULL AND revisado_en IS NOT NULL)
 ),
 CONSTRAINT expediente_normativo_observado_motivo CHECK(
   estado NOT IN ('OBSERVADA','DESCARTADA') OR length(btrim(comentario_revision))>=10
 ),
 CONSTRAINT expediente_normativo_doble_firma CHECK(revisado_por IS NULL OR revisado_por<>creado_por)
);
CREATE INDEX expediente_normativo_demo_idx ON public.demo_expedientes_normativos
(id_demo,estado,creado_en DESC);
ALTER TABLE public.demo_expedientes_normativos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.demo_expedientes_normativos FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.demo_expedientes_normativos TO authenticated;
CREATE POLICY expediente_normativo_propietario_lee
ON public.demo_expedientes_normativos FOR SELECT TO authenticated USING(
 EXISTS(SELECT 1 FROM public.entornos_demo d WHERE d.id_demo=demo_expedientes_normativos.id_demo
 AND d.id_usuario=(SELECT auth.uid()))
);

CREATE TABLE public.demo_normativa_auditoria (
 id_evento bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 id_demo uuid NOT NULL REFERENCES public.entornos_demo(id_demo),
 id_expediente uuid REFERENCES public.demo_expedientes_normativos(id_expediente),
 accion text NOT NULL CHECK(accion IN ('INVITACION_CREADA','INVITACION_REVOCADA',
 'INVITACION_ACEPTADA','INVITACION_RECHAZADA','EXPEDIENTE_CREADO','EVIDENCIA_REVISADA','OBSERVADA','DESCARTADA')),
 actor uuid NOT NULL REFERENCES auth.users(id),
 detalle text NOT NULL DEFAULT '',
 instante timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.demo_normativa_auditoria ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.demo_normativa_auditoria FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.demo_normativa_auditoria TO authenticated;
CREATE POLICY normativa_auditoria_owner_lee
ON public.demo_normativa_auditoria FOR SELECT TO authenticated USING(
 EXISTS(SELECT 1 FROM public.entornos_demo d
 WHERE d.id_demo=demo_normativa_auditoria.id_demo AND d.id_usuario=(SELECT auth.uid()))
);

-- Las decisiones finalizadas NO pueden reescribirse ni borrarse.
CREATE OR REPLACE FUNCTION public.bloquear_mutacion_expediente_normativo()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Expediente normativo inmutable'; END IF;
 IF OLD.estado<>'PENDIENTE_REVISION'
 OR NEW.id_demo<>OLD.id_demo OR NEW.id_regla<>OLD.id_regla
 OR NEW.ambito<>OLD.ambito OR NEW.url_evidencia<>OLD.url_evidencia
 OR NEW.resumen<>OLD.resumen OR NEW.creado_por<>OLD.creado_por
 OR NEW.creado_en<>OLD.creado_en THEN
   RAISE EXCEPTION 'No se modifica una evidencia presentada';
 END IF;
 RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.bloquear_mutacion_expediente_normativo() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER expediente_normativo_inmutable
BEFORE UPDATE OR DELETE ON public.demo_expedientes_normativos
FOR EACH ROW EXECUTE FUNCTION public.bloquear_mutacion_expediente_normativo();

CREATE OR REPLACE FUNCTION public.invitar_validador_normativo_demo(p_correo text,p_activo boolean DEFAULT true)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_actor uuid:=(SELECT auth.uid());v_demo uuid;v_invitado uuid;
BEGIN
 IF v_actor IS NULL OR p_correo IS NULL OR p_activo IS NULL
 OR length(btrim(p_correo)) NOT BETWEEN 3 AND 254 THEN
 RAISE EXCEPTION 'Datos de invitación inválidos'; END IF;
 SELECT id_demo INTO v_demo FROM public.entornos_demo
 WHERE id_usuario=v_actor AND fecha_inicio<=now() AND fecha_vencimiento>now()
 FOR UPDATE;
 IF v_demo IS NULL THEN RAISE EXCEPTION 'Demo no disponible'; END IF;
 SELECT id INTO v_invitado FROM auth.users
 WHERE lower(email)=lower(btrim(p_correo)) AND email_confirmed_at IS NOT NULL;
 IF v_invitado IS NULL OR v_invitado=v_actor THEN
 RAISE EXCEPTION 'Use otra cuenta existente con correo verificado'; END IF;
 INSERT INTO public.demo_validadores_normativos(id_demo,id_usuario,asignado_por,activo,aceptado_en)
 VALUES(v_demo,v_invitado,v_actor,p_activo,NULL)
 ON CONFLICT(id_demo,id_usuario) DO UPDATE SET
 activo=EXCLUDED.activo,aceptado_en=NULL,actualizado_en=now();
 INSERT INTO public.demo_normativa_auditoria(id_demo,accion,actor,detalle)
 VALUES(v_demo,CASE WHEN p_activo THEN 'INVITACION_CREADA' ELSE 'INVITACION_REVOCADA' END,
 v_actor,'Cuenta de revisor: '||v_invitado::text);
 RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.invitar_validador_normativo_demo(text,boolean)
FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.invitar_validador_normativo_demo(text,boolean)
TO authenticated;

CREATE OR REPLACE FUNCTION public.responder_validador_normativo_demo(p_id_demo uuid,p_acepta boolean)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_actor uuid:=(SELECT auth.uid());v_afectado uuid;
BEGIN
 IF v_actor IS NULL OR p_id_demo IS NULL OR p_acepta IS NULL THEN
 RAISE EXCEPTION 'Solicitud inválida'; END IF;
 PERFORM 1 FROM public.entornos_demo
 WHERE id_demo=p_id_demo AND fecha_inicio<=now() AND fecha_vencimiento>now() FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Demo no disponible'; END IF;
 UPDATE public.demo_validadores_normativos v
 SET aceptado_en=CASE WHEN p_acepta THEN now() ELSE NULL END,
 activo=p_acepta, actualizado_en=now()
 WHERE v.id_demo=p_id_demo AND v.id_usuario=v_actor
 AND v.activo AND v.aceptado_en IS NULL
 RETURNING v.id_usuario INTO v_afectado;
 IF v_afectado IS NULL THEN RAISE EXCEPTION 'No existe invitación pendiente'; END IF;
 INSERT INTO public.demo_normativa_auditoria(id_demo,accion,actor)
 VALUES(p_id_demo,CASE WHEN p_acepta THEN 'INVITACION_ACEPTADA' ELSE 'INVITACION_RECHAZADA' END,v_actor);
 RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.responder_validador_normativo_demo(uuid,boolean)
FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.responder_validador_normativo_demo(uuid,boolean)
TO authenticated;
