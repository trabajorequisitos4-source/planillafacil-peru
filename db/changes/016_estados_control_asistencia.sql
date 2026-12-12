-- Estado del control mensual de ASISTENCIA, independiente de demo_planillas.
CREATE TABLE public.demo_periodos_asistencia (
 id_demo uuid NOT NULL REFERENCES public.entornos_demo(id_demo),
 periodo date NOT NULL CHECK(EXTRACT(DAY FROM periodo)=1),
 estado text NOT NULL DEFAULT 'BORRADOR' CHECK(estado IN ('BORRADOR','EN_REVISION','CERRADO')),
 modificado_por uuid NOT NULL REFERENCES auth.users(id),
 creado_en timestamptz NOT NULL DEFAULT now(),
 cambiado_en timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(id_demo,periodo)
);
ALTER TABLE public.demo_periodos_asistencia ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.demo_periodos_asistencia FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.demo_periodos_asistencia TO authenticated;
CREATE POLICY periodos_asistencia_select_dueno
ON public.demo_periodos_asistencia FOR SELECT TO authenticated
USING(EXISTS(
 SELECT 1 FROM public.entornos_demo d
 WHERE d.id_demo=demo_periodos_asistencia.id_demo AND d.id_usuario=(SELECT auth.uid())
));

CREATE TABLE public.demo_periodos_asistencia_auditoria(
 id_evento bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 id_demo uuid NOT NULL REFERENCES public.entornos_demo(id_demo),
 periodo date NOT NULL,
 anterior text,
 nuevo text NOT NULL,
 usuario uuid NOT NULL REFERENCES auth.users(id),
 creado_en timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.demo_periodos_asistencia_auditoria ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.demo_periodos_asistencia_auditoria FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.demo_periodos_asistencia_auditoria TO authenticated;
CREATE POLICY periodos_auditoria_select_dueno
ON public.demo_periodos_asistencia_auditoria FOR SELECT TO authenticated
USING(EXISTS(SELECT 1 FROM public.entornos_demo d
  WHERE d.id_demo=demo_periodos_asistencia_auditoria.id_demo
  AND d.id_usuario=(SELECT auth.uid())
));

CREATE OR REPLACE FUNCTION public.cambiar_estado_asistencia_demo(p_periodo date,p_estado text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 v_usuario uuid := (SELECT auth.uid());
 v_demo uuid;
 v_anterior text;
 v_pendientes integer;
 v_registros integer;
BEGIN
 IF v_usuario IS NULL OR p_periodo IS NULL OR EXTRACT(DAY FROM p_periodo)<>1
  OR p_estado IS NULL OR p_estado NOT IN ('BORRADOR','EN_REVISION','CERRADO') THEN
  RAISE EXCEPTION 'Periodo o estado inválido';
 END IF;
 SELECT d.id_demo INTO v_demo FROM public.entornos_demo d
 WHERE d.id_usuario=v_usuario AND d.fecha_inicio<=now()
  AND d.fecha_vencimiento>now()
 FOR UPDATE;
 IF v_demo IS NULL THEN RAISE EXCEPTION 'Demo no disponible'; END IF;

 SELECT estado INTO v_anterior FROM public.demo_periodos_asistencia
 WHERE id_demo=v_demo AND periodo=p_periodo FOR UPDATE;

 IF v_anterior IS NULL THEN
  IF p_estado<>'BORRADOR' THEN
   RAISE EXCEPTION 'Inicie el control mensual en BORRADOR';
  END IF;
  INSERT INTO public.demo_periodos_asistencia(id_demo,periodo,estado,modificado_por)
  VALUES(v_demo,p_periodo,'BORRADOR',v_usuario);
 ELSIF v_anterior='BORRADOR' AND p_estado='EN_REVISION' THEN
  UPDATE public.demo_periodos_asistencia SET estado='EN_REVISION',
   modificado_por=v_usuario,cambiado_en=now()
  WHERE id_demo=v_demo AND periodo=p_periodo;
 ELSIF v_anterior='EN_REVISION' AND p_estado='CERRADO' THEN
  IF (p_periodo+INTERVAL '1 month')::date > CURRENT_DATE THEN
   RAISE EXCEPTION 'No se cierra un mes que aún no ha terminado';
  END IF;
  SELECT COUNT(*) INTO v_pendientes
  FROM public.demo_incidencias_asistencia i
  JOIN public.demo_incidencias_revisiones r ON r.id_incidencia=i.id_incidencia
  WHERE i.id_demo=v_demo AND i.fecha>=p_periodo
   AND i.fecha<(p_periodo+INTERVAL '1 month')::date
   AND r.estado='PENDIENTE';
  IF v_pendientes>0 THEN
   RAISE EXCEPTION 'Existen % incidencias sin revisión',v_pendientes;
  END IF;
  SELECT coalesce(sum(dias_sin_registro),0)::integer,
   coalesce(sum(dias_programados),0)::integer
  INTO v_pendientes,v_registros
  FROM public.resumen_asistencia_demo(p_periodo);
  IF v_registros=0 OR v_pendientes>0 THEN
   RAISE EXCEPTION 'El periodo tiene % jornadas pendientes o sin programación',v_pendientes;
  END IF;
  UPDATE public.demo_periodos_asistencia SET estado='CERRADO',
   modificado_por=v_usuario,cambiado_en=now()
  WHERE id_demo=v_demo AND periodo=p_periodo;
 ELSE
  RAISE EXCEPTION 'Transición no permitida';
 END IF;
 INSERT INTO public.demo_periodos_asistencia_auditoria
 (id_demo,periodo,anterior,nuevo,usuario)
 VALUES(v_demo,p_periodo,v_anterior,p_estado,v_usuario);
 RETURN p_estado;
END;
$$;
REVOKE ALL ON FUNCTION public.cambiar_estado_asistencia_demo(date,text)
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.cambiar_estado_asistencia_demo(date,text)
 TO authenticated;

-- Un periodo cerrado es de solo lectura. Bloquea nuevas incidencias y ediciones.
CREATE OR REPLACE FUNCTION public.bloquear_incidencia_periodo_cerrado()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_id_demo uuid; v_fecha date;
BEGIN
 IF TG_OP='DELETE' THEN
   v_id_demo:=OLD.id_demo; v_fecha:=OLD.fecha;
 ELSE
   v_id_demo:=NEW.id_demo; v_fecha:=NEW.fecha;
 END IF;
 IF EXISTS(SELECT 1 FROM public.demo_periodos_asistencia p
 WHERE p.id_demo=v_id_demo
   AND p.periodo=date_trunc('month',v_fecha::timestamp)::date
   AND p.estado='CERRADO') THEN
   RAISE EXCEPTION 'Mes de asistencia cerrado: no se permiten cambios';
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 RETURN NEW;
END;
$$;
CREATE TRIGGER incidencia_verificar_periodo
BEFORE INSERT OR UPDATE OR DELETE ON public.demo_incidencias_asistencia
FOR EACH ROW EXECUTE FUNCTION public.bloquear_incidencia_periodo_cerrado();
REVOKE ALL ON FUNCTION public.bloquear_incidencia_periodo_cerrado()
 FROM PUBLIC,anon,authenticated;
