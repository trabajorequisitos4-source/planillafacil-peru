-- PlanillaFacil Peru v2: flujo de aprobacion laboral (aplicado en Supabase)
CREATE SCHEMA IF NOT EXISTS app_private;
REVOKE ALL ON SCHEMA app_private FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS app_private.aprobadores_laborales (
  id_usuario uuid PRIMARY KEY REFERENCES auth.users(id),
  designado_por uuid REFERENCES auth.users(id),
  fecha_designacion timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE app_private.aprobadores_laborales ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app_private.aprobadores_laborales FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION app_private.bloquear_version_aprobada()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
BEGIN
  IF TG_OP='DELETE' THEN
    IF OLD.estado='APROBADO' THEN
      RAISE EXCEPTION 'Una version aprobada no puede eliminarse';
    END IF;
    RETURN OLD;
  END IF;
  IF OLD.estado='APROBADO' THEN
    RAISE EXCEPTION 'Una version aprobada es inmutable';
  END IF;
  IF NEW.estado='APROBADO'
    AND (OLD.estado <> 'PENDIENTE'
      OR (SELECT auth.uid()) IS NULL
      OR NOT EXISTS (
        SELECT 1 FROM app_private.aprobadores_laborales a
        WHERE a.id_usuario=(SELECT auth.uid())
      )
      OR NEW.aprobado_por IS DISTINCT FROM (SELECT auth.uid())
      OR NEW.fecha_aprobacion IS NULL
      OR NEW.fecha_aprobacion > now()
      OR NEW.fecha_aprobacion < now() - interval '5 minutes'
      OR NEW.codigo IS DISTINCT FROM OLD.codigo
      OR NEW.alcance IS DISTINCT FROM OLD.alcance
      OR NEW.valor IS DISTINCT FROM OLD.valor
      OR NEW.vigencia_desde IS DISTINCT FROM OLD.vigencia_desde
      OR NEW.vigencia_hasta IS DISTINCT FROM OLD.vigencia_hasta
      OR NEW.fuente_url IS DISTINCT FROM OLD.fuente_url
      OR NEW.fuente_documento IS DISTINCT FROM OLD.fuente_documento)
  THEN
    RAISE EXCEPTION 'La aprobacion requiere un administrador autorizado y datos sin cambios';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_bloquear_version_aprobada
ON public.parametros_laborales_versiones;
CREATE TRIGGER trigger_bloquear_version_aprobada
BEFORE UPDATE OR DELETE ON public.parametros_laborales_versiones
FOR EACH ROW EXECUTE FUNCTION app_private.bloquear_version_aprobada();

CREATE OR REPLACE FUNCTION public.aprobar_version_laboral(p_id_version uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE
  v_usuario uuid := (SELECT auth.uid());
  v_version uuid;
BEGIN
  IF v_usuario IS NULL OR NOT EXISTS (
    SELECT 1 FROM app_private.aprobadores_laborales a
    WHERE a.id_usuario=v_usuario
  ) THEN
    RAISE EXCEPTION 'No autorizado para aprobar parametros';
  END IF;
  UPDATE public.parametros_laborales_versiones v
  SET estado='APROBADO', aprobado_por=v_usuario, fecha_aprobacion=now()
  WHERE v.id_version=p_id_version AND v.estado='PENDIENTE'
    AND v.fuente_url IS NOT NULL AND length(btrim(v.fuente_url))>0
  RETURNING v.id_version INTO v_version;
  IF v_version IS NULL THEN
    RAISE EXCEPTION 'No hay version pendiente con fuente valida';
  END IF;
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.aprobar_version_laboral(uuid)
  FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.aprobar_version_laboral(uuid)
  TO authenticated;
REVOKE ALL ON FUNCTION app_private.bloquear_version_aprobada()
  FROM PUBLIC,anon,authenticated;
