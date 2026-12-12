-- PlanillaFácil Perú · Sprint 1 (seguridad) · completa HU003 y HU010.
-- HU003: el DUENO cambia el rol de un colaborador de SU empresa (auditado).
-- HU010: doble factor TOTP de Supabase Auth; si un usuario lo activó, sus datos
--        de empresa y membresía solo se leen con una sesión AAL2.
-- HU011 (recuperar contraseña) usa Supabase Auth y no requiere cambios aquí.
-- Reejecutable. No borra datos.
BEGIN;

-- ---------------------------------------------------------------------
-- HU003 · Cambiar el rol de un colaborador
-- ---------------------------------------------------------------------
ALTER TABLE app_private.auditoria_membresias_empresa
  ADD COLUMN IF NOT EXISTS rol_nuevo text;

DO $do$
DECLARE c text;
BEGIN
  FOR c IN SELECT conname FROM pg_constraint
           WHERE conrelid = 'app_private.auditoria_membresias_empresa'::regclass
             AND contype = 'c' AND pg_get_constraintdef(oid) ILIKE '%accion%'
  LOOP
    EXECUTE format('ALTER TABLE app_private.auditoria_membresias_empresa DROP CONSTRAINT %I', c);
  END LOOP;
  ALTER TABLE app_private.auditoria_membresias_empresa
    ADD CONSTRAINT auditoria_membresias_empresa_accion_check
    CHECK (accion IN ('RETIRAR', 'CAMBIAR_ROL'));
END $do$;

CREATE OR REPLACE FUNCTION public.cambiar_rol_miembro_empresa(
  p_id_empresa uuid, p_id_usuario uuid, p_rol text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $fn$
DECLARE
  v_actor uuid := (SELECT auth.uid());
  v_rol_actual text;
  v_id_rol uuid;
BEGIN
  IF v_actor IS NULL OR p_id_empresa IS NULL OR p_id_usuario IS NULL OR p_rol IS NULL
     OR p_id_usuario = v_actor THEN
    RAISE EXCEPTION 'Operación no autorizada' USING ERRCODE = '42501';
  END IF;
  -- Serializa cambios por empresa, igual que retirar_miembro_empresa.
  PERFORM 1 FROM public.empresas e WHERE e.id_empresa = p_id_empresa FOR UPDATE;
  IF NOT FOUND OR NOT EXISTS (
    SELECT 1 FROM public.empresa_usuarios m JOIN public.roles r ON r.id_rol = m.id_rol
    WHERE m.id_empresa = p_id_empresa AND m.id_usuario = v_actor
      AND r.nombre = 'DUENO' AND r.estado = 'ACTIVO') THEN
    RAISE EXCEPTION 'Solo el dueño puede cambiar roles' USING ERRCODE = '42501';
  END IF;
  -- Mismos roles que se pueden otorgar por invitación.
  SELECT r.id_rol INTO v_id_rol FROM public.roles r
  WHERE r.nombre = p_rol AND r.estado = 'ACTIVO' AND r.nombre IN ('REVISOR', 'CONTADOR', 'RRHH');
  IF v_id_rol IS NULL THEN
    RAISE EXCEPTION 'Rol no permitido' USING ERRCODE = '22023';
  END IF;
  SELECT r.nombre INTO v_rol_actual
  FROM public.empresa_usuarios m JOIN public.roles r ON r.id_rol = m.id_rol
  WHERE m.id_empresa = p_id_empresa AND m.id_usuario = p_id_usuario
  FOR UPDATE OF m;
  IF v_rol_actual IS NULL THEN
    RAISE EXCEPTION 'El colaborador no pertenece a esta empresa' USING ERRCODE = '42501';
  END IF;
  IF v_rol_actual IN ('DUENO', 'ADMIN') THEN
    RAISE EXCEPTION 'No puedes cambiar el rol de propietarios o administradores' USING ERRCODE = '42501';
  END IF;
  IF v_rol_actual = p_rol THEN
    RETURN true;
  END IF;
  UPDATE public.empresa_usuarios SET id_rol = v_id_rol
  WHERE id_empresa = p_id_empresa AND id_usuario = p_id_usuario;
  INSERT INTO app_private.auditoria_membresias_empresa(
    id_empresa, id_usuario_afectado, ejecutado_por, accion, rol_anterior, rol_nuevo)
  VALUES (p_id_empresa, p_id_usuario, v_actor, 'CAMBIAR_ROL', v_rol_actual, p_rol);
  RETURN true;
END;
$fn$;

REVOKE ALL ON FUNCTION public.cambiar_rol_miembro_empresa(uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cambiar_rol_miembro_empresa(uuid, uuid, text) TO authenticated;

-- ---------------------------------------------------------------------
-- HU010 · Doble factor (AAL2)
-- ---------------------------------------------------------------------
-- Verdadero si el usuario no tiene doble factor o si su sesión ya es AAL2.
CREATE OR REPLACE FUNCTION public.sesion_cumple_mfa()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $fn$
  SELECT NOT EXISTS (
           SELECT 1 FROM auth.mfa_factors f
           WHERE f.user_id = (SELECT auth.uid()) AND f.status = 'verified')
      OR coalesce((SELECT auth.jwt()) ->> 'aal', 'aal1') = 'aal2';
$fn$;

-- Refleja en usuarios.mfa_activo si el usuario tiene un factor verificado.
CREATE OR REPLACE FUNCTION public.sincronizar_mfa()
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $fn$
DECLARE v_actor uuid := (SELECT auth.uid()); v_activo boolean;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Operación no autorizada' USING ERRCODE = '42501';
  END IF;
  v_activo := EXISTS (SELECT 1 FROM auth.mfa_factors f WHERE f.user_id = v_actor AND f.status = 'verified');
  UPDATE public.usuarios SET mfa_activo = v_activo WHERE id_usuario = v_actor;
  RETURN v_activo;
END;
$fn$;

REVOKE ALL ON FUNCTION public.sesion_cumple_mfa() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sesion_cumple_mfa() TO authenticated;
REVOKE ALL ON FUNCTION public.sincronizar_mfa() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sincronizar_mfa() TO authenticated;

-- Políticas restrictivas: se suman a las existentes (no las reemplazan).
DROP POLICY IF EXISTS exigir_mfa_usuarios ON public.usuarios;
CREATE POLICY exigir_mfa_usuarios ON public.usuarios
  AS RESTRICTIVE FOR ALL TO authenticated USING ((SELECT public.sesion_cumple_mfa()));
DROP POLICY IF EXISTS exigir_mfa_empresas ON public.empresas;
CREATE POLICY exigir_mfa_empresas ON public.empresas
  AS RESTRICTIVE FOR ALL TO authenticated USING ((SELECT public.sesion_cumple_mfa()));
DROP POLICY IF EXISTS exigir_mfa_empresa_usuarios ON public.empresa_usuarios;
CREATE POLICY exigir_mfa_empresa_usuarios ON public.empresa_usuarios
  AS RESTRICTIVE FOR ALL TO authenticated USING ((SELECT public.sesion_cumple_mfa()));

COMMIT;
