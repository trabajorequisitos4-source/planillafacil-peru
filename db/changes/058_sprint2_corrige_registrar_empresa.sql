-- PlanillaFácil Perú · Sprint 2 · Corrección de registrar_empresa (HU013)
-- En el proyecto de Supabase, empresas.ultimo_digito_ruc es una columna GENERATED ALWAYS,
-- por lo que la versión de la migración 055 fallaba con el error 428C9 al registrar una empresa.
-- Esta versión ya no escribe esa columna (solo la completa donde no es generada).
-- Reejecutable; no modifica datos.
BEGIN;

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

COMMIT;
NOTIFY pgrst, 'reload schema';
