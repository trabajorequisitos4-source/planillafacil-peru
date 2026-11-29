-- Segregación de funciones en entorno DEMO: owner registra, reviewer autoriza.
CREATE TABLE public.demo_revisores_autorizados (
 id_demo uuid NOT NULL REFERENCES public.entornos_demo(id_demo) ON DELETE RESTRICT,
 id_revisor uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 creado_por uuid NOT NULL REFERENCES auth.users(id),
 activo boolean NOT NULL DEFAULT true,
 creado_en timestamptz NOT NULL DEFAULT now(),
 actualizado_en timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (id_demo,id_revisor)
);
ALTER TABLE public.demo_revisores_autorizados ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.demo_revisores_autorizados FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.demo_revisores_autorizados TO authenticated;
CREATE POLICY demo_revisores_propietario_lee ON public.demo_revisores_autorizados
 FOR SELECT TO authenticated USING(
 EXISTS(SELECT 1 FROM public.entornos_demo d WHERE d.id_demo=demo_revisores_autorizados.id_demo
 AND d.id_usuario=(SELECT auth.uid()))
 OR id_revisor=(SELECT auth.uid())
);

CREATE TABLE public.demo_revisores_auditoria (
 id_evento bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 id_demo uuid NOT NULL REFERENCES public.entornos_demo(id_demo),
 id_revisor uuid NOT NULL REFERENCES auth.users(id),
 activo_anterior boolean,
 activo_nuevo boolean NOT NULL,
 actor uuid NOT NULL REFERENCES auth.users(id),
 creado_en timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.demo_revisores_auditoria ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.demo_revisores_auditoria FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.demo_revisores_auditoria TO authenticated;
CREATE POLICY demo_revisores_auditoria_propietario_lee
 ON public.demo_revisores_auditoria FOR SELECT TO authenticated
 USING(EXISTS(SELECT 1 FROM public.entornos_demo d WHERE d.id_demo=demo_revisores_auditoria.id_demo
   AND d.id_usuario=(SELECT auth.uid())));

-- El propietario delega solo en una cuenta registrada y con correo confirmado.
-- No se concede automaticamente acceso por poseer un rol global.
CREATE OR REPLACE FUNCTION public.designar_revisor_incidencias_demo(
 p_correo text, p_activo boolean DEFAULT true
)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_usuario uuid:=(SELECT auth.uid());
 v_demo uuid; v_revisor uuid; v_previo boolean;
BEGIN
 IF v_usuario IS NULL OR p_correo IS NULL OR p_activo IS NULL
  OR char_length(p_correo)>254 OR char_length(btrim(p_correo))=0 THEN
   RAISE EXCEPTION 'Datos inválidos para designar revisor';
 END IF;
 SELECT d.id_demo INTO v_demo FROM public.entornos_demo d
 WHERE d.id_usuario=v_usuario AND d.fecha_inicio<=now() AND d.fecha_vencimiento>now()
 FOR UPDATE;
 IF v_demo IS NULL THEN RAISE EXCEPTION 'Demo no disponible'; END IF;

 SELECT u.id INTO v_revisor FROM auth.users u
 WHERE lower(u.email)=lower(btrim(p_correo)) AND u.email_confirmed_at IS NOT NULL;
 IF v_revisor IS NULL OR v_revisor=v_usuario THEN
  RAISE EXCEPTION 'Seleccione otra cuenta registrada y verificada';
 END IF;
 SELECT a.activo INTO v_previo FROM public.demo_revisores_autorizados a
 WHERE a.id_demo=v_demo AND a.id_revisor=v_revisor FOR UPDATE;

 INSERT INTO public.demo_revisores_autorizados(id_demo,id_revisor,creado_por,activo)
 VALUES(v_demo,v_revisor,v_usuario,p_activo)
 ON CONFLICT(id_demo,id_revisor)
 DO UPDATE SET activo=EXCLUDED.activo,actualizado_en=now();

 INSERT INTO public.demo_revisores_auditoria
 (id_demo,id_revisor,activo_anterior,activo_nuevo,actor)
 VALUES(v_demo,v_revisor,v_previo,p_activo,v_usuario);
 RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.designar_revisor_incidencias_demo(text,boolean)
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.designar_revisor_incidencias_demo(text,boolean)
 TO authenticated;

-- El dueño ve su demo; el revisor delegado ve solo la cola de incidencias asignada.
CREATE OR REPLACE FUNCTION public.listar_revision_incidencias_demo(p_periodo date)
RETURNS TABLE (
 id_incidencia uuid,id_demo uuid,fecha date,
 trabajador text,tipo text,minutos_tardanza integer,observacion text,
 estado text,comentario text,revisado_en timestamptz,
 puede_revisar boolean,puede_delegar boolean
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE v_usuario uuid := (SELECT auth.uid()); v_demo uuid; v_dueno boolean; v_revisor boolean;
BEGIN
 IF v_usuario IS NULL OR p_periodo IS NULL OR EXTRACT(DAY FROM p_periodo)<>1 THEN
  RAISE EXCEPTION 'Sesión o periodo inválido';
 END IF;
 SELECT d.id_demo, d.id_usuario=v_usuario INTO v_demo,v_dueno
 FROM public.entornos_demo d
 WHERE d.fecha_inicio<=now() AND d.fecha_vencimiento>now()
 AND (d.id_usuario=v_usuario OR EXISTS(
   SELECT 1 FROM public.demo_revisores_autorizados a
   WHERE a.id_demo=d.id_demo AND a.id_revisor=v_usuario AND a.activo))
 ORDER BY CASE WHEN d.id_usuario=v_usuario THEN 0 ELSE 1 END
 LIMIT 1;

 IF v_demo IS NULL THEN RAISE EXCEPTION 'Sin permisos de revisión en una demo activa'; END IF;
 SELECT EXISTS(SELECT 1 FROM public.demo_revisores_autorizados a
 WHERE a.id_demo=v_demo AND a.id_revisor=v_usuario AND a.activo)
 INTO v_revisor;

 RETURN QUERY SELECT
  i.id_incidencia,i.id_demo,i.fecha,
  (t.nombres||' '||t.apellidos)::text,i.tipo,i.minutos_tardanza,i.observacion,
  r.estado,r.comentario,r.revisado_en,
  (v_revisor AND NOT v_dueno AND i.registrado_por<>v_usuario),
  v_dueno
 FROM public.demo_incidencias_asistencia i
 JOIN public.demo_trabajadores t ON t.id_trabajador=i.id_trabajador
 JOIN public.demo_incidencias_revisiones r ON r.id_incidencia=i.id_incidencia
 WHERE i.id_demo=v_demo
  AND i.fecha>=p_periodo AND i.fecha<(p_periodo+interval '1 month')::date
 ORDER BY i.fecha DESC,t.apellidos,t.nombres;
END;
$$;
REVOKE ALL ON FUNCTION public.listar_revision_incidencias_demo(date)
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.listar_revision_incidencias_demo(date)
 TO authenticated;

-- Reemplaza el flujo anterior, que permitia autoaprobacion del propietario.
CREATE OR REPLACE FUNCTION public.revisar_incidencia_demo(
 p_id_incidencia uuid,p_decision text,p_comentario text DEFAULT ''
)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_usuario uuid:=(SELECT auth.uid()); v_demo uuid; v_registrador uuid;
 v_estado text;v_propietario uuid;v_incidencia uuid;
BEGIN
 IF v_usuario IS NULL OR p_id_incidencia IS NULL
  OR p_decision IS NULL OR p_decision NOT IN ('APROBADA','OBSERVADA','RECHAZADA')
  OR p_comentario IS NULL OR char_length(p_comentario)>500
  OR (p_decision IN ('OBSERVADA','RECHAZADA') AND char_length(btrim(p_comentario))=0)
 THEN RAISE EXCEPTION 'Datos de revisión inválidos'; END IF;

 SELECT i.id_demo,i.registrado_por INTO v_demo,v_registrador
 FROM public.demo_incidencias_asistencia i
 WHERE i.id_incidencia=p_id_incidencia;
 IF v_demo IS NULL THEN RAISE EXCEPTION 'Incidencia no disponible'; END IF;

 -- Lock del mismo entorno serializa delegación y revisión.
 SELECT d.id_usuario INTO v_propietario
 FROM public.entornos_demo d
 WHERE d.id_demo=v_demo AND d.fecha_inicio<=now()
 AND d.fecha_vencimiento>now()
 FOR UPDATE;
 IF v_propietario IS NULL
 OR v_propietario=v_usuario OR v_registrador=v_usuario
 OR NOT EXISTS(SELECT 1 FROM public.demo_revisores_autorizados a
  WHERE a.id_demo=v_demo AND a.id_revisor=v_usuario AND a.activo)
 THEN RAISE EXCEPTION 'No autorizado para revisar esta incidencia'; END IF;

 SELECT i.id_incidencia INTO v_incidencia
 FROM public.demo_incidencias_asistencia i
 WHERE i.id_incidencia=p_id_incidencia AND i.id_demo=v_demo FOR UPDATE;

 SELECT r.estado INTO v_estado FROM public.demo_incidencias_revisiones r
 WHERE r.id_incidencia=v_incidencia AND r.id_demo=v_demo FOR UPDATE;
 IF v_estado IS DISTINCT FROM 'PENDIENTE' THEN
  RAISE EXCEPTION 'Incidencia ya revisada o sin expediente';
 END IF;
 IF EXISTS(SELECT 1 FROM public.demo_periodos_asistencia p
 WHERE p.id_demo=v_demo AND p.periodo=date_trunc('month',(
  SELECT fecha FROM public.demo_incidencias_asistencia WHERE id_incidencia=v_incidencia
 )::timestamp)::date AND p.estado='CERRADO') THEN
  RAISE EXCEPTION 'Periodo cerrado, revisión no permitida';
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
