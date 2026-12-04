-- PlanillaFácil Perú · Sprint 2 · RF004 Gestión de empresas (HU013–HU016).
-- HU013: el usuario registra su empresa con un RUC válido y queda como DUENO.
-- HU014: la búsqueda se hace en la página sobre las empresas visibles por RLS.
-- HU015: solo el DUENO modifica razón social, régimen y fecha de REMYPE (el RUC no cambia).
-- HU016: solo el DUENO elimina una empresa sin trabajadores ni otros colaboradores.
-- Todo cambio queda en app_private.auditoria_empresas. Reejecutable. No borra datos existentes.
BEGIN;

CREATE TABLE IF NOT EXISTS app_private.auditoria_empresas (
  id_evento     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  id_empresa    uuid NOT NULL,                 -- sin FK: el evento ELIMINAR debe sobrevivir a la empresa
  ruc           char(11) NOT NULL,
  accion        text NOT NULL CHECK (accion IN ('REGISTRAR', 'MODIFICAR', 'ELIMINAR')),
  ejecutado_por uuid NOT NULL REFERENCES auth.users(id),
  antes         jsonb,
  despues       jsonb,
  fecha         timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE app_private.auditoria_empresas ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app_private.auditoria_empresas FROM PUBLIC, anon, authenticated;

-- Dígito verificador del RUC (SUNAT): pesos 5,4,3,2,7,6,5,4,3,2 sobre los 10 primeros dígitos.
CREATE OR REPLACE FUNCTION public.ruc_es_valido(p_ruc text)
RETURNS boolean
LANGUAGE plpgsql IMMUTABLE SET search_path TO ''
AS $fn$
DECLARE
  pesos int[] := ARRAY[5,4,3,2,7,6,5,4,3,2];
  suma int := 0;
  dv int;
BEGIN
  IF p_ruc IS NULL OR p_ruc !~ '^(10|15|16|17|20)[0-9]{9}$' THEN
    RETURN false;
  END IF;
  FOR i IN 1..10 LOOP
    suma := suma + substr(p_ruc, i, 1)::int * pesos[i];
  END LOOP;
  dv := 11 - (suma % 11);
  IF dv = 10 THEN dv := 0; ELSIF dv = 11 THEN dv := 1; END IF;
  RETURN dv = substr(p_ruc, 11, 1)::int;
END;
$fn$;
GRANT EXECUTE ON FUNCTION public.ruc_es_valido(text) TO authenticated;
REVOKE ALL ON FUNCTION public.ruc_es_valido(text) FROM anon;

-- Rol del usuario de la sesión en una empresa (NULL si no es miembro).
CREATE OR REPLACE FUNCTION public.mi_rol_en_empresa(p_id_empresa uuid)
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $fn$
  SELECT r.nombre FROM public.empresa_usuarios m JOIN public.roles r ON r.id_rol = m.id_rol
  WHERE m.id_empresa = p_id_empresa AND m.id_usuario = (SELECT auth.uid()) AND r.estado = 'ACTIVO'
$fn$;
REVOKE ALL ON FUNCTION public.mi_rol_en_empresa(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mi_rol_en_empresa(uuid) TO authenticated;

-- HU013 · Registrar empresa
CREATE OR REPLACE FUNCTION public.registrar_empresa(
  p_ruc text, p_razon_social text, p_regimen text, p_fecha_remype date DEFAULT NULL)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $fn$
DECLARE
  v_actor uuid := (SELECT auth.uid());
  v_razon text := btrim(regexp_replace(coalesce(p_razon_social, ''), '\s+', ' ', 'g'));
  v_id uuid;
  v_dueno uuid;
  v_recientes int;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Debe iniciar sesión' USING ERRCODE = '28000';
  END IF;
  IF NOT public.ruc_es_valido(p_ruc) THEN
    RAISE EXCEPTION 'El RUC no es válido' USING ERRCODE = '22023';
  END IF;
  IF char_length(v_razon) NOT BETWEEN 3 AND 200 THEN
    RAISE EXCEPTION 'La razón social debe tener entre 3 y 200 caracteres' USING ERRCODE = '22023';
  END IF;
  IF p_regimen NOT IN ('MICRO', 'PEQUENA', 'GENERAL') THEN
    RAISE EXCEPTION 'Régimen no permitido' USING ERRCODE = '22023';
  END IF;
  IF p_regimen = 'GENERAL' AND p_fecha_remype IS NOT NULL THEN
    RAISE EXCEPTION 'El régimen general no lleva fecha de REMYPE' USING ERRCODE = '22023';
  END IF;
  IF p_regimen IN ('MICRO', 'PEQUENA') AND (p_fecha_remype IS NULL OR p_fecha_remype > current_date) THEN
    RAISE EXCEPTION 'Indique la fecha de inscripción en el REMYPE' USING ERRCODE = '22023';
  END IF;
  -- Evita registros masivos: como máximo 3 empresas nuevas por usuario cada 24 horas.
  SELECT count(*) INTO v_recientes FROM app_private.auditoria_empresas
  WHERE ejecutado_por = v_actor AND accion = 'REGISTRAR' AND fecha > now() - interval '24 hours';
  IF v_recientes >= 3 THEN
    RAISE EXCEPTION 'Límite de 3 empresas nuevas por día' USING ERRCODE = '54000';
  END IF;
  IF EXISTS (SELECT 1 FROM public.empresas WHERE ruc = p_ruc) THEN
    RAISE EXCEPTION 'El RUC ya está registrado' USING ERRCODE = '23505';
  END IF;
  SELECT id_rol INTO v_dueno FROM public.roles WHERE nombre = 'DUENO' AND estado = 'ACTIVO';
  INSERT INTO public.empresas (ruc, razon_social, regimen_empresa, fecha_remype)
  VALUES (p_ruc, upper(v_razon), p_regimen, p_fecha_remype)
  RETURNING id_empresa INTO v_id;
  -- En Supabase, ultimo_digito_ruc es una columna generada (se calcula sola a partir del RUC).
  -- Solo se completa a mano donde todavía es una columna normal.
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'public' AND table_name = 'empresas'
               AND column_name = 'ultimo_digito_ruc' AND is_generated = 'NEVER') THEN
    EXECUTE 'UPDATE public.empresas SET ultimo_digito_ruc = $1 WHERE id_empresa = $2'
      USING substr(p_ruc, 11, 1)::smallint, v_id;
  END IF;
  INSERT INTO public.empresa_usuarios (id_empresa, id_usuario, id_rol) VALUES (v_id, v_actor, v_dueno);
  INSERT INTO app_private.auditoria_empresas (id_empresa, ruc, accion, ejecutado_por, despues)
  SELECT v_id, p_ruc, 'REGISTRAR', v_actor, to_jsonb(e) - 'id_empresa' FROM public.empresas e WHERE e.id_empresa = v_id;
  RETURN v_id;
EXCEPTION WHEN unique_violation THEN
  RAISE EXCEPTION 'El RUC ya está registrado' USING ERRCODE = '23505';
END;
$fn$;
REVOKE ALL ON FUNCTION public.registrar_empresa(text, text, text, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.registrar_empresa(text, text, text, date) TO authenticated;

-- HU015 · Modificar empresa (solo DUENO; el RUC no se modifica)
CREATE OR REPLACE FUNCTION public.modificar_empresa(
  p_id_empresa uuid, p_razon_social text, p_regimen text, p_fecha_remype date DEFAULT NULL)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $fn$
DECLARE
  v_actor uuid := (SELECT auth.uid());
  v_razon text := upper(btrim(regexp_replace(coalesce(p_razon_social, ''), '\s+', ' ', 'g')));
  v_antes jsonb;
  v_ruc char(11);
BEGIN
  IF v_actor IS NULL OR public.mi_rol_en_empresa(p_id_empresa) IS DISTINCT FROM 'DUENO' THEN
    RAISE EXCEPTION 'Solo el dueño puede modificar la empresa' USING ERRCODE = '42501';
  END IF;
  IF char_length(v_razon) NOT BETWEEN 3 AND 200 OR p_regimen NOT IN ('MICRO', 'PEQUENA', 'GENERAL')
     OR (p_regimen = 'GENERAL' AND p_fecha_remype IS NOT NULL)
     OR (p_regimen IN ('MICRO', 'PEQUENA') AND (p_fecha_remype IS NULL OR p_fecha_remype > current_date)) THEN
    RAISE EXCEPTION 'Datos de empresa inválidos' USING ERRCODE = '22023';
  END IF;
  SELECT to_jsonb(e) - 'id_empresa', e.ruc INTO v_antes, v_ruc FROM public.empresas e WHERE e.id_empresa = p_id_empresa FOR UPDATE;
  UPDATE public.empresas SET razon_social = v_razon, regimen_empresa = p_regimen, fecha_remype = p_fecha_remype
  WHERE id_empresa = p_id_empresa;
  INSERT INTO app_private.auditoria_empresas (id_empresa, ruc, accion, ejecutado_por, antes, despues)
  SELECT p_id_empresa, v_ruc, 'MODIFICAR', v_actor, v_antes, to_jsonb(e) - 'id_empresa' FROM public.empresas e WHERE e.id_empresa = p_id_empresa;
  RETURN true;
END;
$fn$;
REVOKE ALL ON FUNCTION public.modificar_empresa(uuid, text, text, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.modificar_empresa(uuid, text, text, date) TO authenticated;

-- HU016 · Eliminar empresa (solo DUENO; sin trabajadores ni otros colaboradores)
CREATE OR REPLACE FUNCTION public.eliminar_empresa(p_id_empresa uuid, p_ruc_confirmacion text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $fn$
DECLARE
  v_actor uuid := (SELECT auth.uid());
  v_antes jsonb;
  v_ruc char(11);
BEGIN
  IF v_actor IS NULL OR public.mi_rol_en_empresa(p_id_empresa) IS DISTINCT FROM 'DUENO' THEN
    RAISE EXCEPTION 'Solo el dueño puede eliminar la empresa' USING ERRCODE = '42501';
  END IF;
  SELECT to_jsonb(e) - 'id_empresa', e.ruc INTO v_antes, v_ruc FROM public.empresas e WHERE e.id_empresa = p_id_empresa FOR UPDATE;
  IF v_ruc IS DISTINCT FROM p_ruc_confirmacion THEN
    RAISE EXCEPTION 'Escriba el RUC de la empresa para confirmar' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (SELECT 1 FROM public.empresa_usuarios WHERE id_empresa = p_id_empresa AND id_usuario <> v_actor) THEN
    RAISE EXCEPTION 'Primero retire a los colaboradores de la empresa' USING ERRCODE = '23503';
  END IF;
  -- La tabla de trabajadores se crea en la migración 056; si existe, no se elimina una empresa con trabajadores.
  IF to_regclass('public.trabajadores') IS NOT NULL THEN
    IF EXISTS (SELECT 1 FROM public.trabajadores WHERE id_empresa = p_id_empresa) THEN
      RAISE EXCEPTION 'La empresa tiene trabajadores registrados' USING ERRCODE = '23503';
    END IF;
  END IF;
  DELETE FROM public.empresa_usuarios WHERE id_empresa = p_id_empresa;
  DELETE FROM public.empresas WHERE id_empresa = p_id_empresa;  -- invitaciones y auditoría de membresías se eliminan en cascada
  INSERT INTO app_private.auditoria_empresas (id_empresa, ruc, accion, ejecutado_por, antes)
  VALUES (p_id_empresa, v_ruc, 'ELIMINAR', v_actor, v_antes);
  RETURN true;
EXCEPTION WHEN foreign_key_violation THEN
  RAISE EXCEPTION 'La empresa tiene información asociada y no se puede eliminar' USING ERRCODE = '23503';
END;
$fn$;
REVOKE ALL ON FUNCTION public.eliminar_empresa(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.eliminar_empresa(uuid, text) TO authenticated;

COMMIT;
