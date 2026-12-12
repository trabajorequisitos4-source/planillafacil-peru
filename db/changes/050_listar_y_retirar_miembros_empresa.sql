-- PlanillaFácil Perú: gestión de miembros existentes sin depender de SMTP.
-- Solo el DUENO puede consultar o retirar miembros no propietarios de SU empresa.
-- Los cambios no revocan Auth; quitan inmediatamente el acceso respaldado por membresía.
CREATE TABLE app_private.auditoria_membresias_empresa (
  id_evento uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  id_empresa uuid NOT NULL REFERENCES public.empresas(id_empresa) ON DELETE CASCADE,
  id_usuario_afectado uuid NOT NULL REFERENCES auth.users(id),
  ejecutado_por uuid NOT NULL REFERENCES auth.users(id),
  accion text NOT NULL CHECK(accion IN ('RETIRAR')),
  rol_anterior text NOT NULL,
  fecha timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX auditoria_membresias_empresa_empresa_fecha_idx
  ON app_private.auditoria_membresias_empresa(id_empresa,fecha DESC);
ALTER TABLE app_private.auditoria_membresias_empresa ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app_private.auditoria_membresias_empresa FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.listar_miembros_empresa(p_id_empresa uuid)
RETURNS TABLE(id_usuario uuid, correo text, rol text, es_propietario boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO ''
AS $fn$
DECLARE v_actor uuid := (SELECT auth.uid());
BEGIN
  IF v_actor IS NULL OR p_id_empresa IS NULL OR NOT EXISTS(
    SELECT 1 FROM public.empresa_usuarios u JOIN public.roles r ON r.id_rol=u.id_rol
    WHERE u.id_empresa=p_id_empresa AND u.id_usuario=v_actor
      AND r.nombre='DUENO' AND r.estado='ACTIVO'
  ) THEN
    RAISE EXCEPTION 'No autorizado para consultar miembros' USING ERRCODE='42501';
  END IF;
  RETURN QUERY
    SELECT m.id_usuario, lower(a.email)::text, r.nombre::text,
      (r.nombre='DUENO') AS es_propietario
    FROM public.empresa_usuarios m
    JOIN public.roles r ON r.id_rol=m.id_rol
    JOIN auth.users a ON a.id=m.id_usuario
    WHERE m.id_empresa=p_id_empresa
    ORDER BY (r.nombre='DUENO') DESC, lower(a.email);
END;
$fn$;

CREATE OR REPLACE FUNCTION public.retirar_miembro_empresa(p_id_empresa uuid,p_id_usuario uuid)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $fn$
DECLARE
 v_actor uuid := (SELECT auth.uid());
 v_rol text;
BEGIN
 IF v_actor IS NULL OR p_id_empresa IS NULL OR p_id_usuario IS NULL
   OR p_id_usuario=v_actor THEN
   RAISE EXCEPTION 'Operación no autorizada' USING ERRCODE='42501';
 END IF;
 -- Serializa cambios por empresa para reducir carreras con nuevas invitaciones.
 PERFORM 1 FROM public.empresas e WHERE e.id_empresa=p_id_empresa FOR UPDATE;
 IF NOT FOUND OR NOT EXISTS(
   SELECT 1 FROM public.empresa_usuarios m JOIN public.roles r ON r.id_rol=m.id_rol
   WHERE m.id_empresa=p_id_empresa AND m.id_usuario=v_actor
      AND r.nombre='DUENO' AND r.estado='ACTIVO'
 ) THEN
   RAISE EXCEPTION 'Solo el dueño puede retirar colaboradores' USING ERRCODE='42501';
 END IF;

 SELECT r.nombre INTO v_rol
 FROM public.empresa_usuarios m JOIN public.roles r ON r.id_rol=m.id_rol
 WHERE m.id_empresa=p_id_empresa AND m.id_usuario=p_id_usuario FOR UPDATE OF m;
 IF v_rol IS NULL THEN RAISE EXCEPTION 'El colaborador no pertenece a esta empresa' USING ERRCODE='42501'; END IF;
 IF v_rol IN ('DUENO','ADMIN') THEN
   RAISE EXCEPTION 'No puedes retirar propietarios o administradores desde esta pantalla'
   USING ERRCODE='42501';
 END IF;

 DELETE FROM public.empresa_usuarios
 WHERE id_empresa=p_id_empresa AND id_usuario=p_id_usuario;
 IF NOT FOUND THEN
   RAISE EXCEPTION 'El colaborador ya no pertenece a la empresa' USING ERRCODE='42501';
 END IF;
 INSERT INTO app_private.auditoria_membresias_empresa(
   id_empresa,id_usuario_afectado,ejecutado_por,accion,rol_anterior
 ) VALUES(p_id_empresa,p_id_usuario,v_actor,'RETIRAR',v_rol);
 RETURN true;
END;
$fn$;

REVOKE ALL ON FUNCTION public.listar_miembros_empresa(uuid)
  FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.retirar_miembro_empresa(uuid,uuid)
  FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.listar_miembros_empresa(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.retirar_miembro_empresa(uuid,uuid) TO authenticated;

COMMENT ON FUNCTION public.retirar_miembro_empresa(uuid,uuid) IS
  'Retira membresía y registra auditoría; no afecta Auth ni datos históricos; solo DUENO.';
