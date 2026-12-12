-- Jornada semanal de referencia de cada trabajador en DEMO.
-- No configura jornadas nocturnas ni aplica deducciones salariales.
CREATE TABLE public.demo_horarios_semanales (
  id_demo uuid NOT NULL,
  id_trabajador uuid NOT NULL,
  dia_semana smallint NOT NULL CHECK (dia_semana BETWEEN 1 AND 7),
  inicio time without time zone NOT NULL,
  fin time without time zone NOT NULL,
  descanso_minutos integer NOT NULL DEFAULT 0,
  registrado_por uuid NOT NULL REFERENCES auth.users(id),
  actualizado_en timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(id_trabajador,dia_semana),
  CONSTRAINT horario_propiedad_fk FOREIGN KEY(id_demo,id_trabajador)
    REFERENCES public.demo_trabajadores(id_demo,id_trabajador),
  CONSTRAINT horario_diurno_valido CHECK (
     fin > inicio
     AND descanso_minutos >= 0
     AND descanso_minutos < EXTRACT(EPOCH FROM (fin-inicio)) / 60
  )
);
CREATE INDEX horarios_demo_idx ON public.demo_horarios_semanales(id_demo,id_trabajador);
ALTER TABLE public.demo_horarios_semanales ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.demo_horarios_semanales FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.demo_horarios_semanales TO authenticated;
CREATE POLICY horario_select_propietario
ON public.demo_horarios_semanales FOR SELECT TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.entornos_demo d
  WHERE d.id_demo=demo_horarios_semanales.id_demo
    AND d.id_usuario=(SELECT auth.uid())
));

CREATE TABLE public.demo_horarios_auditoria (
  id_evento bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id_demo uuid NOT NULL,
  id_trabajador uuid NOT NULL,
  dia_semana smallint NOT NULL,
  operacion text NOT NULL CHECK (operacion IN ('CREADO','ACTUALIZADO','DESCANSO')),
  anterior jsonb,
  nuevo jsonb,
  actor uuid NOT NULL REFERENCES auth.users(id),
  creado_en timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.demo_horarios_auditoria ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.demo_horarios_auditoria FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.demo_horarios_auditoria TO authenticated;
CREATE POLICY horarios_auditoria_select_propietario
ON public.demo_horarios_auditoria FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.entornos_demo d
  WHERE d.id_demo=demo_horarios_auditoria.id_demo
    AND d.id_usuario=(SELECT auth.uid())
));

CREATE OR REPLACE FUNCTION public.configurar_horario_demo(
 p_id_trabajador uuid,
 p_dia_semana integer,
 p_laborable boolean,
 p_inicio time without time zone DEFAULT NULL,
 p_fin time without time zone DEFAULT NULL,
 p_descanso_minutos integer DEFAULT 0
)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE
 v_usuario uuid := (SELECT auth.uid());
 v_demo uuid;
 v_anterior public.demo_horarios_semanales%ROWTYPE;
 v_nuevo public.demo_horarios_semanales%ROWTYPE;
BEGIN
 IF v_usuario IS NULL THEN RAISE EXCEPTION 'Debe iniciar sesion'; END IF;
 IF p_id_trabajador IS NULL OR p_dia_semana NOT BETWEEN 1 AND 7
    OR p_dia_semana IS NULL OR p_laborable IS NULL THEN
   RAISE EXCEPTION 'Trabajador o dia invalido';
 END IF;
 IF p_laborable AND (p_inicio IS NULL OR p_fin IS NULL
    OR p_fin <= p_inicio OR p_descanso_minutos IS NULL
    OR p_descanso_minutos < 0
    OR p_descanso_minutos >= EXTRACT(EPOCH FROM (p_fin-p_inicio))/60) THEN
   RAISE EXCEPTION 'Horario diurno o descanso invalido';
 END IF;
 IF NOT p_laborable AND (p_inicio IS NOT NULL OR p_fin IS NOT NULL) THEN
   RAISE EXCEPTION 'Dia no laborable no admite horas';
 END IF;
 SELECT d.id_demo INTO v_demo
 FROM public.entornos_demo d
 WHERE d.id_usuario=v_usuario AND d.fecha_inicio<=now()
   AND d.fecha_vencimiento>now()
 FOR UPDATE;
 IF v_demo IS NULL THEN RAISE EXCEPTION 'Demo no disponible'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.demo_trabajadores t
   WHERE t.id_demo=v_demo AND t.id_trabajador=p_id_trabajador) THEN
   RAISE EXCEPTION 'Trabajador no pertenece a su demo';
 END IF;

 SELECT * INTO v_anterior
 FROM public.demo_horarios_semanales
 WHERE id_trabajador=p_id_trabajador AND dia_semana=p_dia_semana
 FOR UPDATE;

 IF p_laborable THEN
  INSERT INTO public.demo_horarios_semanales
    (id_demo,id_trabajador,dia_semana,inicio,fin,descanso_minutos,registrado_por)
  VALUES(v_demo,p_id_trabajador,p_dia_semana,p_inicio,p_fin,
    p_descanso_minutos,v_usuario)
  ON CONFLICT(id_trabajador,dia_semana) DO UPDATE
  SET inicio=EXCLUDED.inicio,fin=EXCLUDED.fin,
      descanso_minutos=EXCLUDED.descanso_minutos,
      registrado_por=EXCLUDED.registrado_por,actualizado_en=now()
  RETURNING * INTO v_nuevo;
 ELSE
  DELETE FROM public.demo_horarios_semanales
  WHERE id_trabajador=p_id_trabajador AND dia_semana=p_dia_semana;
 END IF;
 INSERT INTO public.demo_horarios_auditoria
 (id_demo,id_trabajador,dia_semana,operacion,anterior,nuevo,actor)
 VALUES (v_demo,p_id_trabajador,p_dia_semana,
   CASE WHEN NOT p_laborable THEN 'DESCANSO'
      WHEN v_anterior.id_trabajador IS NULL THEN 'CREADO'
      ELSE 'ACTUALIZADO' END,
   CASE WHEN v_anterior.id_trabajador IS NULL THEN NULL
   ELSE jsonb_build_object('inicio',v_anterior.inicio,'fin',v_anterior.fin,
       'descanso_minutos',v_anterior.descanso_minutos) END,
   CASE WHEN NOT p_laborable THEN NULL
   ELSE jsonb_build_object('inicio',v_nuevo.inicio,'fin',v_nuevo.fin,
       'descanso_minutos',v_nuevo.descanso_minutos) END,
   v_usuario);
 RETURN TRUE;
END;
$$;
REVOKE ALL ON FUNCTION public.configurar_horario_demo(uuid,integer,boolean,time,time,integer)
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.configurar_horario_demo(uuid,integer,boolean,time,time,integer)
 TO authenticated;
