-- Horarios con vigencia desde/hasta [), baseline de los horarios demo existentes.
-- No cambia las planillas ni los registros de asistencia.
CREATE TABLE public.demo_horarios_vigencias (
 id_version uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 id_demo uuid NOT NULL,
 id_trabajador uuid NOT NULL,
 dia_semana smallint NOT NULL CHECK(dia_semana BETWEEN 1 AND 7),
 vigente_desde date NOT NULL,
 vigente_hasta date,
 laborable boolean NOT NULL,
 inicio time,
 fin time,
 descanso_minutos integer NOT NULL DEFAULT 0,
 creado_por uuid NOT NULL REFERENCES auth.users(id),
 creado_en timestamptz NOT NULL DEFAULT now(),
 CONSTRAINT horario_vigencia_trabajador_fk FOREIGN KEY(id_demo,id_trabajador)
  REFERENCES public.demo_trabajadores(id_demo,id_trabajador),
 CONSTRAINT horario_vigencia_rango CHECK(vigente_hasta IS NULL OR vigente_hasta>vigente_desde),
 CONSTRAINT horario_vigencia_horas CHECK(
   (laborable AND inicio IS NOT NULL AND fin IS NOT NULL AND fin>inicio
    AND descanso_minutos>=0
    AND descanso_minutos<EXTRACT(EPOCH FROM (fin-inicio))/60)
   OR
   (NOT laborable AND inicio IS NULL AND fin IS NULL AND descanso_minutos=0)
 )
);
ALTER TABLE public.demo_horarios_vigencias ADD CONSTRAINT horario_vigencia_sin_solapamiento
 EXCLUDE USING gist (
   id_trabajador WITH =,
   dia_semana WITH =,
   daterange(vigente_desde,COALESCE(vigente_hasta,'infinity'::date),'[)') WITH &&
 );
CREATE INDEX horario_vigencia_demo_idx ON public.demo_horarios_vigencias(id_demo,id_trabajador,dia_semana);
ALTER TABLE public.demo_horarios_vigencias ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.demo_horarios_vigencias FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.demo_horarios_vigencias TO authenticated;
CREATE POLICY horarios_vigencias_lectura_propietario
 ON public.demo_horarios_vigencias FOR SELECT TO authenticated
 USING(EXISTS(
  SELECT 1 FROM public.entornos_demo d
  WHERE d.id_demo=demo_horarios_vigencias.id_demo
    AND d.id_usuario=(SELECT auth.uid())
 ));

-- Baseline: horarios ficticios ya cargados en noviembre de 2026.
-- Aplicar únicamente si esa plantilla ya existe; evita reinterpretar periodos previos.
INSERT INTO public.demo_horarios_vigencias(
 id_demo,id_trabajador,dia_semana,vigente_desde,vigente_hasta,
 laborable,inicio,fin,descanso_minutos,creado_por)
SELECT h.id_demo,h.id_trabajador,h.dia_semana,DATE '2026-11-01',NULL,
 true,h.inicio,h.fin,h.descanso_minutos,h.registrado_por
FROM public.demo_horarios_semanales h;

-- Preservar la función original como legado SOLO para lecturas ya almacenadas.
-- Evitar escrituras que obviarían la vigencia.
REVOKE EXECUTE ON FUNCTION public.configurar_horario_demo(uuid,integer,boolean,time,time,integer)
 FROM authenticated;

CREATE OR REPLACE FUNCTION public.programar_horario_demo(
 p_id_trabajador uuid,
 p_dia_semana integer,
 p_vigente_desde date,
 p_laborable boolean,
 p_inicio time DEFAULT NULL,
 p_fin time DEFAULT NULL,
 p_descanso_minutos integer DEFAULT 0
)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE
 v_usuario uuid := (SELECT auth.uid());
 v_demo uuid;
 v_previo public.demo_horarios_vigencias%ROWTYPE;
 v_nuevo uuid;
BEGIN
 IF v_usuario IS NULL OR p_id_trabajador IS NULL
    OR p_dia_semana NOT BETWEEN 1 AND 7 OR p_dia_semana IS NULL
    OR p_vigente_desde IS NULL OR p_vigente_desde<CURRENT_DATE
    OR p_laborable IS NULL THEN
  RAISE EXCEPTION 'Usuario, dia o vigencia invalida';
 END IF;
 IF (p_laborable AND (p_inicio IS NULL OR p_fin IS NULL
       OR p_fin<=p_inicio OR p_descanso_minutos IS NULL
       OR p_descanso_minutos<0
       OR p_descanso_minutos>=EXTRACT(EPOCH FROM (p_fin-p_inicio))/60))
    OR (NOT p_laborable AND (p_inicio IS NOT NULL OR p_fin IS NOT NULL
       OR p_descanso_minutos<>0)) THEN
  RAISE EXCEPTION 'Horario invalido';
 END IF;

 SELECT d.id_demo INTO v_demo
 FROM public.entornos_demo d
 WHERE d.id_usuario=v_usuario
 AND d.fecha_inicio<=now() AND d.fecha_vencimiento>now()
 FOR UPDATE;
 IF v_demo IS NULL THEN RAISE EXCEPTION 'Demo no disponible'; END IF;

 -- Serializa todos los cambios para este trabajador incluso si no hay versión.
 PERFORM 1 FROM public.demo_trabajadores t
 WHERE t.id_demo=v_demo AND t.id_trabajador=p_id_trabajador FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Trabajador no autorizado'; END IF;

 SELECT * INTO v_previo
 FROM public.demo_horarios_vigencias h
 WHERE h.id_demo=v_demo AND h.id_trabajador=p_id_trabajador
  AND h.dia_semana=p_dia_semana AND h.vigente_hasta IS NULL
 FOR UPDATE;

 IF v_previo.id_version IS NOT NULL THEN
  IF p_vigente_desde<=v_previo.vigente_desde THEN
    RAISE EXCEPTION 'La nueva vigencia debe comenzar despues de la anterior';
  END IF;
  UPDATE public.demo_horarios_vigencias
  SET vigente_hasta=p_vigente_desde WHERE id_version=v_previo.id_version;
 END IF;

 INSERT INTO public.demo_horarios_vigencias
 (id_demo,id_trabajador,dia_semana,vigente_desde,laborable,inicio,fin,
  descanso_minutos,creado_por)
 VALUES (v_demo,p_id_trabajador,p_dia_semana,p_vigente_desde,
  p_laborable,p_inicio,p_fin,p_descanso_minutos,v_usuario)
 RETURNING id_version INTO v_nuevo;

 INSERT INTO public.demo_horarios_auditoria
 (id_demo,id_trabajador,dia_semana,operacion,anterior,nuevo,actor)
 VALUES(v_demo,p_id_trabajador,p_dia_semana,
  CASE WHEN NOT p_laborable THEN 'DESCANSO'
       WHEN v_previo.id_version IS NULL THEN 'CREADO'
       ELSE 'ACTUALIZADO' END,
  CASE WHEN v_previo.id_version IS NULL THEN NULL
       ELSE jsonb_build_object('inicio',v_previo.inicio,'fin',v_previo.fin,
         'descanso_minutos',v_previo.descanso_minutos,
         'vigente_desde',v_previo.vigente_desde,'laborable',v_previo.laborable)
  END,
  jsonb_build_object('inicio',p_inicio,'fin',p_fin,
    'descanso_minutos',p_descanso_minutos,'vigente_desde',p_vigente_desde,
    'laborable',p_laborable),v_usuario);
 RETURN v_nuevo;
END;
$$;
REVOKE ALL ON FUNCTION public.programar_horario_demo(uuid,integer,date,boolean,time,time,integer)
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.programar_horario_demo(uuid,integer,date,boolean,time,time,integer)
 TO authenticated;
