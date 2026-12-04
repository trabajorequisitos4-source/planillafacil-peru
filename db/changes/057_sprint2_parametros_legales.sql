-- PlanillaFácil Perú · Sprint 2 · RF006 Gestión de parámetros legales (HU021–HU024).
-- Administra la tabla de referencia que ya usa el motor laboral (public.demo_parametros_legales_referencia,
-- migración 033): RMV, UIT, tasa de EsSalud, asignación familiar y recargos con su vigencia y su fuente.
-- Las tasas de AFP siguen en el módulo de aprobación existente (parametros_laborales_versiones, /admin/parametros).
-- Solo el administrador normativo (app_private.aprobadores_laborales, función es_aprobador_laboral) puede escribir.
-- Para no alterar cálculos pasados:
--   * un parámetro que ya entró en vigencia solo cambia su fuente, su descripción o la fecha de fin (no hacia el pasado);
--   * solo se eliminan parámetros registrados por error que todavía no entran en vigencia.
-- Cada cambio queda en app_private.auditoria_parametros_legales con la fila anterior. Reejecutable.
BEGIN;

CREATE TABLE IF NOT EXISTS app_private.auditoria_parametros_legales (
  id_evento     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo        text NOT NULL,
  vigente_desde date NOT NULL,
  accion        text NOT NULL CHECK (accion IN ('REGISTRAR', 'MODIFICAR', 'ELIMINAR')),
  ejecutado_por uuid NOT NULL REFERENCES auth.users(id),
  antes         jsonb,
  despues       jsonb,
  motivo        text,
  fecha         timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE app_private.auditoria_parametros_legales ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app_private.auditoria_parametros_legales FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION app_private.exigir_administrador_normativo()
RETURNS uuid
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO ''
AS $fn$
DECLARE v_actor uuid := (SELECT auth.uid());
BEGIN
  IF v_actor IS NULL OR NOT EXISTS (SELECT 1 FROM app_private.aprobadores_laborales WHERE id_usuario = v_actor) THEN
    RAISE EXCEPTION 'Solo el administrador normativo gestiona parámetros legales' USING ERRCODE = '42501';
  END IF;
  RETURN v_actor;
END;
$fn$;
REVOKE ALL ON FUNCTION app_private.exigir_administrador_normativo() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION app_private.validar_parametro(
  p_codigo text, p_desde date, p_hasta date, p_valor numeric, p_unidad text, p_fuente text, p_descripcion text)
RETURNS void
LANGUAGE plpgsql IMMUTABLE SET search_path TO ''
AS $fn$
BEGIN
  IF p_codigo IS NULL OR p_codigo !~ '^[A-Z][A-Z0-9_]{1,39}$' THEN
    RAISE EXCEPTION 'Código no válido (use mayúsculas, por ejemplo RMV o UIT)' USING ERRCODE = '22023';
  END IF;
  IF p_desde IS NULL OR p_hasta IS NULL OR p_hasta <= p_desde THEN
    RAISE EXCEPTION 'La fecha de fin debe ser posterior a la de inicio' USING ERRCODE = '22023';
  END IF;
  IF p_valor IS NULL OR p_valor < 0 THEN
    RAISE EXCEPTION 'El valor no puede ser negativo' USING ERRCODE = '22023';
  END IF;
  IF p_unidad NOT IN ('PEN', 'FRACCION', 'RECARGO') THEN
    RAISE EXCEPTION 'Unidad no válida' USING ERRCODE = '22023';
  END IF;
  IF p_unidad IN ('FRACCION', 'RECARGO') AND p_valor > 1 THEN
    RAISE EXCEPTION 'Las tasas se escriben como fracción (9 %% = 0.09)' USING ERRCODE = '22023';
  END IF;
  IF p_fuente IS NULL OR p_fuente !~ '^https://[^[:space:]]+$' THEN
    RAISE EXCEPTION 'Indique el enlace https de la norma que lo sustenta' USING ERRCODE = '22023';
  END IF;
  IF p_descripcion IS NULL OR char_length(btrim(p_descripcion)) NOT BETWEEN 5 AND 300 THEN
    RAISE EXCEPTION 'Describa la norma (entre 5 y 300 caracteres)' USING ERRCODE = '22023';
  END IF;
END;
$fn$;
REVOKE ALL ON FUNCTION app_private.validar_parametro(text, date, date, numeric, text, text, text) FROM PUBLIC, anon, authenticated;

-- HU021 · Registrar parámetro con su vigencia
CREATE OR REPLACE FUNCTION public.registrar_parametro_legal(
  p_codigo text, p_vigente_desde date, p_vigente_hasta date, p_valor numeric, p_unidad text,
  p_fuente_url text, p_descripcion text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $fn$
DECLARE v_actor uuid := app_private.exigir_administrador_normativo();
BEGIN
  PERFORM app_private.validar_parametro(p_codigo, p_vigente_desde, p_vigente_hasta, p_valor, p_unidad, p_fuente_url, p_descripcion);
  INSERT INTO public.demo_parametros_legales_referencia (codigo, vigente_desde, vigente_hasta, valor, unidad, fuente_url, descripcion)
  VALUES (p_codigo, p_vigente_desde, p_vigente_hasta, p_valor, p_unidad, p_fuente_url, btrim(p_descripcion));
  INSERT INTO app_private.auditoria_parametros_legales (codigo, vigente_desde, accion, ejecutado_por, despues)
  SELECT p_codigo, p_vigente_desde, 'REGISTRAR', v_actor, to_jsonb(p) FROM public.demo_parametros_legales_referencia p
  WHERE p.codigo = p_codigo AND p.vigente_desde = p_vigente_desde;
  RETURN true;
EXCEPTION
  WHEN exclusion_violation OR unique_violation THEN
    RAISE EXCEPTION 'Las fechas se superponen con otro valor de %; ajuste primero la vigencia anterior', p_codigo USING ERRCODE = '23P01';
END;
$fn$;
REVOKE ALL ON FUNCTION public.registrar_parametro_legal(text, date, date, numeric, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.registrar_parametro_legal(text, date, date, numeric, text, text, text) TO authenticated;

-- HU023 · Modificar parámetro (si ya está vigente, el valor y el inicio no cambian)
CREATE OR REPLACE FUNCTION public.modificar_parametro_legal(
  p_codigo text, p_vigente_desde date, p_valor numeric, p_vigente_hasta date, p_fuente_url text, p_descripcion text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $fn$
DECLARE
  v_actor uuid := app_private.exigir_administrador_normativo();
  v_antes public.demo_parametros_legales_referencia;
BEGIN
  SELECT * INTO v_antes FROM public.demo_parametros_legales_referencia
  WHERE codigo = p_codigo AND vigente_desde = p_vigente_desde FOR UPDATE;
  IF v_antes.codigo IS NULL THEN
    RAISE EXCEPTION 'El parámetro no existe' USING ERRCODE = 'P0002';
  END IF;
  PERFORM app_private.validar_parametro(p_codigo, p_vigente_desde, p_vigente_hasta, p_valor, v_antes.unidad, p_fuente_url, p_descripcion);
  IF v_antes.vigente_desde <= current_date THEN
    IF p_valor <> v_antes.valor THEN
      RAISE EXCEPTION 'El parámetro ya está vigente: su valor no se cambia; registre un nuevo valor desde otra fecha' USING ERRCODE = '22023';
    END IF;
    IF p_vigente_hasta <> v_antes.vigente_hasta AND p_vigente_hasta <= current_date THEN
      RAISE EXCEPTION 'La fecha de fin de un parámetro vigente no puede quedar en el pasado' USING ERRCODE = '22023';
    END IF;
  END IF;
  UPDATE public.demo_parametros_legales_referencia
  SET valor = p_valor, vigente_hasta = p_vigente_hasta, fuente_url = p_fuente_url, descripcion = btrim(p_descripcion)
  WHERE codigo = p_codigo AND vigente_desde = p_vigente_desde;
  INSERT INTO app_private.auditoria_parametros_legales (codigo, vigente_desde, accion, ejecutado_por, antes, despues)
  SELECT p_codigo, p_vigente_desde, 'MODIFICAR', v_actor, to_jsonb(v_antes), to_jsonb(p)
  FROM public.demo_parametros_legales_referencia p WHERE p.codigo = p_codigo AND p.vigente_desde = p_vigente_desde;
  RETURN true;
EXCEPTION
  WHEN exclusion_violation THEN
    RAISE EXCEPTION 'Las fechas se superponen con otro valor de %', p_codigo USING ERRCODE = '23P01';
END;
$fn$;
REVOKE ALL ON FUNCTION public.modificar_parametro_legal(text, date, numeric, date, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.modificar_parametro_legal(text, date, numeric, date, text, text) TO authenticated;

-- HU024 · Eliminar un parámetro registrado por error (solo si todavía no entra en vigencia)
CREATE OR REPLACE FUNCTION public.eliminar_parametro_legal(p_codigo text, p_vigente_desde date, p_motivo text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $fn$
DECLARE
  v_actor uuid := app_private.exigir_administrador_normativo();
  v_antes public.demo_parametros_legales_referencia;
BEGIN
  IF p_motivo IS NULL OR char_length(btrim(p_motivo)) < 5 THEN
    RAISE EXCEPTION 'Explique por qué se elimina' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO v_antes FROM public.demo_parametros_legales_referencia
  WHERE codigo = p_codigo AND vigente_desde = p_vigente_desde FOR UPDATE;
  IF v_antes.codigo IS NULL THEN
    RAISE EXCEPTION 'El parámetro no existe' USING ERRCODE = 'P0002';
  END IF;
  IF v_antes.vigente_desde <= current_date THEN
    RAISE EXCEPTION 'Solo se eliminan parámetros que todavía no entran en vigencia' USING ERRCODE = '22023';
  END IF;
  DELETE FROM public.demo_parametros_legales_referencia WHERE codigo = p_codigo AND vigente_desde = p_vigente_desde;
  INSERT INTO app_private.auditoria_parametros_legales (codigo, vigente_desde, accion, ejecutado_por, antes, motivo)
  VALUES (p_codigo, p_vigente_desde, 'ELIMINAR', v_actor, to_jsonb(v_antes), btrim(p_motivo));
  RETURN true;
END;
$fn$;
REVOKE ALL ON FUNCTION public.eliminar_parametro_legal(text, date, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.eliminar_parametro_legal(text, date, text) TO authenticated;

COMMIT;
