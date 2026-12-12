-- Registro de cambios en perfiles laborales y bloqueo de aprobaciones ficticias.
ALTER TABLE public.demo_perfiles_regimen_laboral
 ADD CONSTRAINT perfil_no_verificado_sin_firma CHECK(NOT regimen_verificado);

CREATE TABLE public.demo_perfiles_regimen_auditoria (
 id_evento bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 id_demo uuid NOT NULL REFERENCES public.entornos_demo(id_demo),
 id_trabajador uuid NOT NULL,
 actor uuid NOT NULL REFERENCES auth.users(id),
 evento text NOT NULL CHECK(evento IN ('CREADO','ACTUALIZADO')),
 valores_previos jsonb,
 valores_nuevos jsonb NOT NULL,
 fecha timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX perfil_regimen_audit_idx ON public.demo_perfiles_regimen_auditoria
(id_demo,id_trabajador,fecha DESC);
ALTER TABLE public.demo_perfiles_regimen_auditoria ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.demo_perfiles_regimen_auditoria FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.demo_perfiles_regimen_auditoria TO authenticated;
CREATE POLICY perfil_regimen_audit_owner_select
ON public.demo_perfiles_regimen_auditoria FOR SELECT TO authenticated USING(
 EXISTS(SELECT 1 FROM public.entornos_demo d
 WHERE d.id_demo=demo_perfiles_regimen_auditoria.id_demo
 AND d.id_usuario=(SELECT auth.uid()))
);

CREATE OR REPLACE FUNCTION public.auditar_perfil_regimen_laboral_demo()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 INSERT INTO public.demo_perfiles_regimen_auditoria
 (id_demo,id_trabajador,actor,evento,valores_previos,valores_nuevos)
 VALUES(
 NEW.id_demo,NEW.id_trabajador,NEW.actualizado_por,
 CASE WHEN TG_OP='INSERT' THEN 'CREADO' ELSE 'ACTUALIZADO' END,
 CASE WHEN TG_OP='INSERT' THEN NULL ELSE
 jsonb_build_object(
  'regimen',OLD.regimen,'regimen_verificado',OLD.regimen_verificado,
  'remype_verificado',OLD.remype_verificado,
  'jornada_horas',OLD.jornada_horas,
  'asignacion_familiar_acreditada',OLD.asignacion_familiar_acreditada,
  'observaciones',OLD.observaciones
 ) END,
 jsonb_build_object(
  'regimen',NEW.regimen,'regimen_verificado',NEW.regimen_verificado,
  'remype_verificado',NEW.remype_verificado,
  'jornada_horas',NEW.jornada_horas,
  'asignacion_familiar_acreditada',NEW.asignacion_familiar_acreditada,
  'observaciones',NEW.observaciones
 ));
 RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.auditar_perfil_regimen_laboral_demo()
 FROM PUBLIC,anon,authenticated;
CREATE TRIGGER perfil_regimen_audit_insert_update
AFTER INSERT OR UPDATE ON public.demo_perfiles_regimen_laboral
FOR EACH ROW EXECUTE FUNCTION public.auditar_perfil_regimen_laboral_demo();

CREATE OR REPLACE FUNCTION public.bloquear_edicion_auditoria_regimen_demo()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 RAISE EXCEPTION 'Auditoría de perfiles inmutable';
END;
$$;
REVOKE ALL ON FUNCTION public.bloquear_edicion_auditoria_regimen_demo()
FROM PUBLIC,anon,authenticated;
CREATE TRIGGER perfil_regimen_audit_inmutable
BEFORE UPDATE OR DELETE ON public.demo_perfiles_regimen_auditoria
FOR EACH ROW EXECUTE FUNCTION public.bloquear_edicion_auditoria_regimen_demo();
