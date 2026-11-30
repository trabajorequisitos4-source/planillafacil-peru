-- Revisión administrativa de incidencias de DEMOSTRACIÓN.
-- APROBADA significa dato revisado, no descuento ni sustento laboral oficial.
CREATE TABLE public.demo_incidencias_revisiones (
  id_incidencia uuid PRIMARY KEY REFERENCES public.demo_incidencias_asistencia(id_incidencia) ON DELETE RESTRICT,
  id_demo uuid NOT NULL REFERENCES public.entornos_demo(id_demo),
  estado text NOT NULL DEFAULT 'PENDIENTE'
    CHECK(estado IN ('PENDIENTE','APROBADA','OBSERVADA','RECHAZADA')),
  comentario text NOT NULL DEFAULT '' CHECK(char_length(comentario)<=500),
  revisado_por uuid REFERENCES auth.users(id),
  revisado_en timestamptz,
  creado_en timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT revision_firma CHECK(
    (estado='PENDIENTE' AND revisado_por IS NULL AND revisado_en IS NULL)
    OR (estado<>'PENDIENTE' AND revisado_por IS NOT NULL AND revisado_en IS NOT NULL)),
  CONSTRAINT revision_rechazo_motivado CHECK(
    estado NOT IN ('OBSERVADA','RECHAZADA') OR char_length(btrim(comentario))>0)
);
CREATE INDEX incidencias_revisiones_estado_idx ON public.demo_incidencias_revisiones(id_demo,estado);
ALTER TABLE public.demo_incidencias_revisiones ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.demo_incidencias_revisiones FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.demo_incidencias_revisiones TO authenticated;
CREATE POLICY revision_lectura_dueno ON public.demo_incidencias_revisiones
 FOR SELECT TO authenticated
 USING(EXISTS(
 SELECT 1 FROM public.entornos_demo d WHERE d.id_demo=demo_incidencias_revisiones.id_demo
 AND d.id_usuario=(SELECT auth.uid())
 ));

CREATE TABLE public.demo_incidencias_revisiones_auditoria (
  id_evento bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id_incidencia uuid NOT NULL REFERENCES public.demo_incidencias_asistencia(id_incidencia),
  id_demo uuid NOT NULL REFERENCES public.entornos_demo(id_demo),
  estado_anterior text NOT NULL,
  estado_nuevo text NOT NULL,
  comentario text NOT NULL,
  actor uuid NOT NULL REFERENCES auth.users(id),
  creado_en timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.demo_incidencias_revisiones_auditoria ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.demo_incidencias_revisiones_auditoria FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.demo_incidencias_revisiones_auditoria TO authenticated;
CREATE POLICY revision_auditoria_lectura_dueno ON public.demo_incidencias_revisiones_auditoria
 FOR SELECT TO authenticated USING(EXISTS(
  SELECT 1 FROM public.entornos_demo d
  WHERE d.id_demo=demo_incidencias_revisiones_auditoria.id_demo
  AND d.id_usuario=(SELECT auth.uid())
 ));

-- Crea una revisión PENDIENTE para cada incidencia nueva.
CREATE OR REPLACE FUNCTION public.crear_revision_incidencia_demo()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 INSERT INTO public.demo_incidencias_revisiones(id_incidencia,id_demo)
 VALUES(NEW.id_incidencia,NEW.id_demo);
 RETURN NEW;
END;
$$;
CREATE TRIGGER asistencia_crear_revision
AFTER INSERT ON public.demo_incidencias_asistencia
FOR EACH ROW EXECUTE FUNCTION public.crear_revision_incidencia_demo();
REVOKE ALL ON FUNCTION public.crear_revision_incidencia_demo()
 FROM PUBLIC,anon,authenticated;

-- Bloquear la modificación de una incidencia que ya recibió decisión.
CREATE OR REPLACE FUNCTION public.bloquear_edicion_incidencia_revisada()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM public.demo_incidencias_revisiones r
   WHERE r.id_incidencia=OLD.id_incidencia AND r.estado<>'PENDIENTE') THEN
  RAISE EXCEPTION 'Incidencia revisada: no se puede modificar directamente';
 END IF;
 RETURN NEW;
END;
$$;
CREATE TRIGGER asistencia_bloquear_cambios_revisados
BEFORE UPDATE OR DELETE ON public.demo_incidencias_asistencia
FOR EACH ROW EXECUTE FUNCTION public.bloquear_edicion_incidencia_revisada();
REVOKE ALL ON FUNCTION public.bloquear_edicion_incidencia_revisada()
 FROM PUBLIC,anon,authenticated;

-- Evitar reescritura o borrado de decisiones desde cualquier operación común.
CREATE OR REPLACE FUNCTION public.bloquear_revision_finalizada()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'No se elimina un expediente de revisión'; END IF;
 IF OLD.estado<>'PENDIENTE' THEN
  RAISE EXCEPTION 'Decisión finalizada: es inmutable';
 END IF;
 RETURN NEW;
END;
$$;
CREATE TRIGGER asistencia_bloquear_decision_finalizada
BEFORE UPDATE OR DELETE ON public.demo_incidencias_revisiones
FOR EACH ROW EXECUTE FUNCTION public.bloquear_revision_finalizada();
REVOKE ALL ON FUNCTION public.bloquear_revision_finalizada()
 FROM PUBLIC,anon,authenticated;

-- Datos demo ya existentes: 9 incidencias, sin decisiones inventadas.
INSERT INTO public.demo_incidencias_revisiones(id_incidencia,id_demo)
SELECT i.id_incidencia,i.id_demo FROM public.demo_incidencias_asistencia i
ON CONFLICT(id_incidencia) DO NOTHING;

CREATE OR REPLACE FUNCTION public.revisar_incidencia_demo(
 p_id_incidencia uuid,p_decision text,p_comentario text DEFAULT ''
)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 v_usuario uuid:=(SELECT auth.uid());
 v_demo uuid;
 v_incidencia uuid;
 v_estado text;
BEGIN
 IF v_usuario IS NULL OR p_id_incidencia IS NULL
  OR p_decision IS NULL OR p_decision NOT IN ('APROBADA','OBSERVADA','RECHAZADA')
  OR p_comentario IS NULL OR char_length(p_comentario)>500
  OR (p_decision IN ('OBSERVADA','RECHAZADA') AND char_length(btrim(p_comentario))=0)
 THEN RAISE EXCEPTION 'Datos de revisión inválidos'; END IF;

 SELECT d.id_demo INTO v_demo FROM public.entornos_demo d
 WHERE d.id_usuario=v_usuario AND d.fecha_inicio<=now() AND d.fecha_vencimiento>now()
 FOR UPDATE;
 IF v_demo IS NULL THEN RAISE EXCEPTION 'Demo no disponible'; END IF;

 SELECT i.id_incidencia INTO v_incidencia
 FROM public.demo_incidencias_asistencia i
 WHERE i.id_incidencia=p_id_incidencia AND i.id_demo=v_demo FOR UPDATE;
 IF v_incidencia IS NULL THEN RAISE EXCEPTION 'Incidencia ajena o no existe'; END IF;

 SELECT r.estado INTO v_estado FROM public.demo_incidencias_revisiones r
 WHERE r.id_incidencia=v_incidencia AND r.id_demo=v_demo FOR UPDATE;
 IF v_estado IS DISTINCT FROM 'PENDIENTE' THEN
  RAISE EXCEPTION 'Incidencia ya revisada o sin expediente';
 END IF;
 UPDATE public.demo_incidencias_revisiones
 SET estado=p_decision,comentario=btrim(p_comentario),
  revisado_por=v_usuario,revisado_en=now()
 WHERE id_incidencia=v_incidencia;

 INSERT INTO public.demo_incidencias_revisiones_auditoria
 (id_incidencia,id_demo,estado_anterior,estado_nuevo,comentario,actor)
 VALUES(v_incidencia,v_demo,'PENDIENTE',p_decision,btrim(p_comentario),v_usuario);
 RETURN TRUE;
END;
$$;
REVOKE ALL ON FUNCTION public.revisar_incidencia_demo(uuid,text,text)
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.revisar_incidencia_demo(uuid,text,text)
 TO authenticated;
