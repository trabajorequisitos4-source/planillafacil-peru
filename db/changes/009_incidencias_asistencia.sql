-- Registro de incidencias de asistencia. Informativo, NO genera descuentos salariales.
CREATE TABLE public.demo_incidencias_asistencia (
  id_incidencia uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  id_demo uuid NOT NULL,
  id_trabajador uuid NOT NULL,
  fecha date NOT NULL,
  tipo text NOT NULL CHECK (tipo IN
    ('ASISTENCIA','INASISTENCIA','TARDANZA','PERMISO','DESCANSO_MEDICO','VACACIONES')),
  minutos_tardanza integer,
  observacion text NOT NULL DEFAULT ''
    CHECK (char_length(observacion) <= 500),
  registrado_por uuid NOT NULL REFERENCES auth.users(id),
  creado_en timestamptz NOT NULL DEFAULT now(),
  actualizado_en timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT asistencia_demo_trabajador_fk
    FOREIGN KEY (id_demo,id_trabajador)
    REFERENCES public.demo_trabajadores(id_demo,id_trabajador),
  CONSTRAINT asistencia_unica_por_dia UNIQUE (id_trabajador,fecha),
  CONSTRAINT asistencia_tardanza_valida CHECK (
    (tipo='TARDANZA' AND minutos_tardanza BETWEEN 1 AND 1440)
    OR (tipo <> 'TARDANZA' AND minutos_tardanza IS NULL)
  )
);
CREATE INDEX demo_incidencias_asistencia_periodo_idx
ON public.demo_incidencias_asistencia (id_demo,fecha,id_trabajador);
ALTER TABLE public.demo_incidencias_asistencia ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.demo_incidencias_asistencia FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.demo_incidencias_asistencia TO authenticated;

CREATE POLICY incidencias_demo_lectura_propietario
ON public.demo_incidencias_asistencia FOR SELECT TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.entornos_demo d
  WHERE d.id_demo=demo_incidencias_asistencia.id_demo
    AND d.id_usuario=(SELECT auth.uid())
));

-- Auditoria persistente de cambios: acceso solo para el propietario,
-- sin permisos de escritura directa para clientes.
CREATE TABLE public.demo_incidencias_asistencia_auditoria (
  id_evento bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id_incidencia uuid NOT NULL,
  id_demo uuid NOT NULL,
  id_trabajador uuid NOT NULL,
  accion text NOT NULL CHECK (accion IN ('CREADA','CORREGIDA')),
  antes jsonb,
  despues jsonb NOT NULL,
  usuario uuid NOT NULL REFERENCES auth.users(id),
  fecha_evento timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX incidencias_auditoria_demo_idx
ON public.demo_incidencias_asistencia_auditoria(id_demo,fecha_evento);
ALTER TABLE public.demo_incidencias_asistencia_auditoria ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.demo_incidencias_asistencia_auditoria FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.demo_incidencias_asistencia_auditoria TO authenticated;
CREATE POLICY auditoria_asistencia_lectura_propietario
ON public.demo_incidencias_asistencia_auditoria FOR SELECT TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.entornos_demo d
  WHERE d.id_demo=demo_incidencias_asistencia_auditoria.id_demo
    AND d.id_usuario=(SELECT auth.uid())
));

CREATE OR REPLACE FUNCTION public.registrar_incidencia_asistencia_demo(
  p_id_trabajador uuid,
  p_fecha date,
  p_tipo text,
  p_minutos_tardanza integer DEFAULT NULL,
  p_observacion text DEFAULT ''
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=''
AS $$
DECLARE
  v_usuario uuid := (SELECT auth.uid());
  v_demo uuid;
  v_ingreso date;
  v_existente public.demo_incidencias_asistencia%ROWTYPE;
  v_nuevo public.demo_incidencias_asistencia%ROWTYPE;
BEGIN
  IF v_usuario IS NULL THEN
    RAISE EXCEPTION 'Debe iniciar sesion';
  END IF;
  IF p_fecha IS NULL OR p_tipo NOT IN
    ('ASISTENCIA','INASISTENCIA','TARDANZA','PERMISO','DESCANSO_MEDICO','VACACIONES')
    OR p_tipo IS NULL THEN
    RAISE EXCEPTION 'Fecha o tipo de incidencia invalido';
  END IF;
  IF p_observacion IS NOT NULL AND char_length(p_observacion)>500 THEN
    RAISE EXCEPTION 'Observacion demasiado larga';
  END IF;
  IF (p_tipo='TARDANZA' AND
      (p_minutos_tardanza IS NULL OR p_minutos_tardanza NOT BETWEEN 1 AND 1440))
    OR (p_tipo<>'TARDANZA' AND p_minutos_tardanza IS NOT NULL) THEN
    RAISE EXCEPTION 'Minutos no validos para el tipo de incidencia';
  END IF;

  SELECT d.id_demo INTO v_demo
  FROM public.entornos_demo d
  WHERE d.id_usuario=v_usuario
    AND d.fecha_inicio<=now()
    AND d.fecha_vencimiento>now()
  FOR UPDATE;
  IF v_demo IS NULL THEN
    RAISE EXCEPTION 'Prueba gratuita no activa';
  END IF;

  SELECT t.fecha_ingreso INTO v_ingreso
  FROM public.demo_trabajadores t
  WHERE t.id_demo=v_demo AND t.id_trabajador=p_id_trabajador;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Trabajador fuera del entorno autorizado';
  END IF;
  IF p_fecha < v_ingreso THEN
    RAISE EXCEPTION 'No se registra asistencia anterior al ingreso';
  END IF;

  SELECT * INTO v_existente
  FROM public.demo_incidencias_asistencia i
  WHERE i.id_trabajador=p_id_trabajador AND i.fecha=p_fecha
  FOR UPDATE;

  INSERT INTO public.demo_incidencias_asistencia(
    id_demo,id_trabajador,fecha,tipo,minutos_tardanza,observacion,registrado_por
  )
  VALUES(
    v_demo,p_id_trabajador,p_fecha,p_tipo,p_minutos_tardanza,
    coalesce(btrim(p_observacion),''),v_usuario
  )
  ON CONFLICT (id_trabajador,fecha) DO UPDATE
  SET tipo=excluded.tipo,
      minutos_tardanza=excluded.minutos_tardanza,
      observacion=excluded.observacion,
      registrado_por=excluded.registrado_por,
      actualizado_en=now()
  RETURNING * INTO v_nuevo;

  INSERT INTO public.demo_incidencias_asistencia_auditoria(
    id_incidencia,id_demo,id_trabajador,accion,antes,despues,usuario
  )
  VALUES(
    v_nuevo.id_incidencia,v_demo,p_id_trabajador,
    CASE WHEN v_existente.id_incidencia IS NULL THEN 'CREADA' ELSE 'CORREGIDA' END,
    CASE WHEN v_existente.id_incidencia IS NULL THEN NULL
      ELSE jsonb_build_object('tipo',v_existente.tipo,
        'minutos_tardanza',v_existente.minutos_tardanza,
        'observacion',v_existente.observacion) END,
    jsonb_build_object('tipo',v_nuevo.tipo,
      'minutos_tardanza',v_nuevo.minutos_tardanza,
      'observacion',v_nuevo.observacion,
      'fecha',v_nuevo.fecha),
    v_usuario
  );
  RETURN v_nuevo.id_incidencia;
END;
$$;

REVOKE ALL ON FUNCTION public.registrar_incidencia_asistencia_demo(uuid,date,text,integer,text)
FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.registrar_incidencia_asistencia_demo(uuid,date,text,integer,text)
TO authenticated;
