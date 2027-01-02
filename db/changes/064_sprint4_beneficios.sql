-- Sprint 4 · Beneficios sociales: gratificaciones, CTS, vacaciones y liquidaciones (HU034–HU049). Reejecutable.
BEGIN;

CREATE TABLE IF NOT EXISTS public.beneficios (
  id_beneficio uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  id_empresa uuid NOT NULL REFERENCES public.empresas(id_empresa),
  id_trabajador uuid NOT NULL REFERENCES public.trabajadores(id_trabajador),
  tipo varchar(13) NOT NULL CHECK (tipo IN ('GRATIFICACION','CTS','LIQUIDACION')),
  periodo_desde date NOT NULL,
  periodo_hasta date NOT NULL CHECK (periodo_hasta >= periodo_desde),
  dias_computables smallint NOT NULL CHECK (dias_computables >= 0),
  monto numeric(12,2) NOT NULL CHECK (monto >= 0),
  detalle jsonb NOT NULL DEFAULT '{}',
  banco varchar(40) NOT NULL DEFAULT '',
  observacion varchar(200) NOT NULL DEFAULT '',
  estado varchar(10) NOT NULL DEFAULT 'PENDIENTE' CHECK (estado IN ('PENDIENTE','PAGADO','ANULADO')),
  fecha_pago date CHECK ((estado = 'PAGADO') = (fecha_pago IS NOT NULL)),
  creado_por uuid NOT NULL REFERENCES auth.users(id),
  fecha_creacion timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE UNIQUE INDEX IF NOT EXISTS beneficio_unico ON public.beneficios (id_trabajador, tipo, periodo_desde) WHERE estado <> 'ANULADO';

CREATE TABLE IF NOT EXISTS public.vacaciones (
  id_vacacion uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  id_empresa uuid NOT NULL REFERENCES public.empresas(id_empresa),
  id_trabajador uuid NOT NULL REFERENCES public.trabajadores(id_trabajador),
  fecha_inicio date NOT NULL,
  fecha_fin date NOT NULL CHECK (fecha_fin >= fecha_inicio),
  dias smallint NOT NULL CHECK (dias BETWEEN 1 AND 30),
  adelanto boolean NOT NULL DEFAULT false,
  estado varchar(10) NOT NULL DEFAULT 'PROGRAMADA' CHECK (estado IN ('PROGRAMADA','ANULADA')),
  creado_por uuid NOT NULL REFERENCES auth.users(id),
  fecha_creacion timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS app_private.auditoria_beneficios (
  id_evento uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  id_empresa uuid NOT NULL, id_registro uuid NOT NULL,
  accion text NOT NULL, ejecutado_por uuid NOT NULL REFERENCES auth.users(id),
  detalle jsonb NOT NULL, fecha timestamptz NOT NULL DEFAULT clock_timestamp()
);

ALTER TABLE public.beneficios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vacaciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_private.auditoria_beneficios ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.beneficios, public.vacaciones, app_private.auditoria_beneficios FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.beneficios, public.vacaciones TO authenticated;
DROP POLICY IF EXISTS beneficios_lectura_por_rol ON public.beneficios;
CREATE POLICY beneficios_lectura_por_rol ON public.beneficios FOR SELECT TO authenticated
  USING ((SELECT public.mi_rol_en_empresa(id_empresa)) IN ('DUENO','RRHH','CONTADOR'));
DROP POLICY IF EXISTS exigir_mfa_beneficios ON public.beneficios;
CREATE POLICY exigir_mfa_beneficios ON public.beneficios AS RESTRICTIVE FOR ALL TO authenticated USING ((SELECT public.sesion_cumple_mfa()));
DROP POLICY IF EXISTS vacaciones_lectura_por_rol ON public.vacaciones;
CREATE POLICY vacaciones_lectura_por_rol ON public.vacaciones FOR SELECT TO authenticated
  USING ((SELECT public.mi_rol_en_empresa(id_empresa)) IN ('DUENO','RRHH','CONTADOR'));
DROP POLICY IF EXISTS exigir_mfa_vacaciones ON public.vacaciones;
CREATE POLICY exigir_mfa_vacaciones ON public.vacaciones AS RESTRICTIVE FOR ALL TO authenticated USING ((SELECT public.sesion_cumple_mfa()));

-- Un beneficio pagado no se puede cambiar ni borrar.
CREATE OR REPLACE FUNCTION app_private.bloquear_beneficio_pagado()
RETURNS trigger LANGUAGE plpgsql SET search_path TO '' AS $fn$
BEGIN
  IF OLD.estado = 'PAGADO' THEN RAISE EXCEPTION 'El beneficio ya está pagado y no se puede modificar' USING ERRCODE = '55000'; END IF;
  RETURN coalesce(NEW, OLD);
END;
$fn$;
DROP TRIGGER IF EXISTS beneficio_pagado_inmutable ON public.beneficios;
CREATE TRIGGER beneficio_pagado_inmutable BEFORE UPDATE OR DELETE ON public.beneficios
  FOR EACH ROW EXECUTE FUNCTION app_private.bloquear_beneficio_pagado();

-- Fracción del beneficio según el régimen del trabajador: general completo, pequeña la mitad, micro nada.
CREATE OR REPLACE FUNCTION app_private.factor_beneficio(p_regimen text)
RETURNS numeric LANGUAGE sql IMMUTABLE SET search_path TO '' AS $fn$
  SELECT CASE p_regimen WHEN 'GENERAL_728' THEN 1 WHEN 'PEQUENA_REMYPE' THEN 0.5 ELSE 0 END
$fn$;

-- Días computables del rango en base 30. p_solo_meses cuenta únicamente meses completos (gratificación).
CREATE OR REPLACE FUNCTION app_private.dias_beneficio(p_id_trabajador uuid, p_desde date, p_hasta date, p_solo_meses boolean)
RETURNS int LANGUAGE sql STABLE SET search_path TO '' AS $fn$
  SELECT greatest(0, coalesce(sum(CASE WHEN p_solo_meses AND x.d < 30 THEN 0 ELSE x.d END), 0)::int
    - coalesce((SELECT sum(cantidad) FROM public.novedades WHERE id_trabajador = p_id_trabajador AND estado = 'VIGENTE'
                AND tipo IN ('FALTA','LICENCIA_SIN_GOCE') AND periodo BETWEEN p_desde AND p_hasta), 0)::int)
  FROM public.trabajadores t
  CROSS JOIN LATERAL (SELECT app_private.dias_del_mes(m::date, t.fecha_ingreso, t.fecha_cese) AS d
                      FROM generate_series(p_desde::timestamp, p_hasta::timestamp, interval '1 month') m) x
  WHERE t.id_trabajador = p_id_trabajador
$fn$;

-- Remuneración computable: básico, asignación familiar y promedio de variables pagadas en 3 meses o más.
CREATE OR REPLACE FUNCTION app_private.remuneracion_computable(p_id_trabajador uuid, p_desde date, p_hasta date)
RETURNS TABLE (regimen text, basico numeric, asignacion numeric, variable numeric)
LANGUAGE plpgsql STABLE SET search_path TO '' AS $fn$
DECLARE t public.trabajadores; h public.historial_laboral; v_ref date;
BEGIN
  SELECT * INTO t FROM public.trabajadores WHERE id_trabajador = p_id_trabajador;
  v_ref := least(p_hasta, coalesce(t.fecha_cese, p_hasta));
  SELECT * INTO h FROM public.historial_laboral
  WHERE id_trabajador = p_id_trabajador AND vigente_desde <= v_ref ORDER BY vigente_desde DESC LIMIT 1;
  IF h.id_historial IS NULL THEN RETURN; END IF;
  regimen := h.regimen_trabajador; basico := h.sueldo_basico;
  asignacion := CASE WHEN h.regimen_trabajador = 'GENERAL_728' AND t.tiene_hijos
    THEN round(app_private.parametro_mes('RMV', date_trunc('month', v_ref)::date)
             * app_private.parametro_mes('ASIGNACION_FAMILIAR_FRACCION', date_trunc('month', v_ref)::date), 2) ELSE 0 END;
  SELECT CASE WHEN count(DISTINCT p.periodo) >= 3 THEN round(sum(c.monto) / 6, 2) ELSE 0 END INTO variable
  FROM public.planillas p JOIN public.detalle_planilla d USING (id_planilla) JOIN public.detalle_concepto c USING (id_detalle)
  WHERE d.id_trabajador = p_id_trabajador AND p.estado <> 'BORRADOR' AND p.periodo BETWEEN p_desde AND p_hasta
    AND c.codigo_concepto IN ('0105','0106','0306');
  RETURN NEXT;
END;
$fn$;

-- Gratificación de un semestre con los días indicados (incluye la bonificación extraordinaria).
CREATE OR REPLACE FUNCTION app_private.armar_gratificacion(p_id_trabajador uuid, p_desde date, p_hasta date, p_dias int)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path TO '' AS $fn$
DECLARE r record; v_grati numeric; v_bono numeric;
BEGIN
  SELECT * INTO r FROM app_private.remuneracion_computable(p_id_trabajador, p_desde, p_hasta);
  v_grati := round((r.basico + r.asignacion + r.variable) * app_private.factor_beneficio(r.regimen) * p_dias / 180, 2);
  v_bono := round(v_grati * app_private.parametro_mes('ESSALUD_TASA', date_trunc('month', p_hasta)::date), 2);
  RETURN jsonb_build_object('regimen', r.regimen, 'basico', r.basico, 'asignacion_familiar', r.asignacion,
    'promedio_variable', r.variable, 'gratificacion', v_grati, 'bonificacion_extraordinaria', v_bono, 'total', v_grati + v_bono);
END;
$fn$;

-- CTS: la base suma un sexto de la última gratificación (la registrada o, si no existe, la que correspondía).
CREATE OR REPLACE FUNCTION app_private.armar_cts(p_id_trabajador uuid, p_desde date, p_hasta date, p_dias int)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path TO '' AS $fn$
DECLARE r record; v_g_desde date; v_g_hasta date; v_grati numeric; v_sexto numeric; v_base numeric;
BEGIN
  SELECT * INTO r FROM app_private.remuneracion_computable(p_id_trabajador, p_desde, p_hasta);
  IF extract(month FROM p_desde) = 5 THEN v_g_desde := make_date(extract(year FROM p_desde)::int, 1, 1);
  ELSE v_g_desde := make_date(extract(year FROM p_desde)::int, 7, 1); END IF;
  v_g_hasta := (v_g_desde + interval '6 months - 1 day')::date;
  SELECT (detalle->>'gratificacion')::numeric INTO v_grati FROM public.beneficios
  WHERE id_trabajador = p_id_trabajador AND tipo = 'GRATIFICACION' AND periodo_desde = v_g_desde AND estado <> 'ANULADO';
  IF v_grati IS NULL THEN
    v_grati := round((r.basico + r.asignacion) * app_private.factor_beneficio(r.regimen)
      * app_private.dias_beneficio(p_id_trabajador, v_g_desde, v_g_hasta, true) / 180, 2);
  END IF;
  v_sexto := round(v_grati / 6, 2);
  v_base := r.basico + r.asignacion + r.variable + v_sexto;
  RETURN jsonb_build_object('regimen', r.regimen, 'basico', r.basico, 'asignacion_familiar', r.asignacion,
    'promedio_variable', r.variable, 'sexto_gratificacion', v_sexto, 'base', v_base,
    'total', round(v_base * app_private.factor_beneficio(r.regimen) * p_dias / 360, 2));
END;
$fn$;

-- HU034 y HU038: calcula para todos los trabajadores con derecho. Semestre 1 o 2.
--   Gratificación: 1 = enero–junio (julio), 2 = julio–diciembre (diciembre).
--   CTS: 1 = noviembre–abril (mayo), 2 = mayo–octubre (noviembre).
CREATE OR REPLACE FUNCTION public.calcular_beneficios(p_id_empresa uuid, p_tipo text, p_anio int, p_semestre int)
RETURNS int LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $fn$
DECLARE v_actor uuid; v_desde date; v_hasta date; r record; d jsonb; v_dias int; v_id uuid; n int := 0;
BEGIN
  v_actor := app_private.exigir_rol(p_id_empresa, ARRAY['DUENO','CONTADOR'], 'Solo el dueño o el contador calculan los beneficios');
  IF p_tipo NOT IN ('GRATIFICACION','CTS') OR p_semestre NOT IN (1,2) OR p_anio NOT BETWEEN 2025 AND 2100 THEN
    RAISE EXCEPTION 'Elija un periodo válido' USING ERRCODE = '22023';
  END IF;
  v_desde := CASE WHEN p_tipo = 'GRATIFICACION' THEN make_date(p_anio, CASE p_semestre WHEN 1 THEN 1 ELSE 7 END, 1)
                  WHEN p_semestre = 1 THEN make_date(p_anio - 1, 11, 1) ELSE make_date(p_anio, 5, 1) END;
  v_hasta := (v_desde + interval '6 months - 1 day')::date;
  IF v_desde > current_date THEN RAISE EXCEPTION 'Ese periodo todavía no empieza' USING ERRCODE = '22023'; END IF;
  PERFORM app_private.tomar_mes(p_id_empresa, v_desde);
  FOR r IN SELECT id_trabajador FROM public.trabajadores
           WHERE id_empresa = p_id_empresa AND fecha_ingreso <= v_hasta AND (fecha_cese IS NULL OR fecha_cese > v_hasta) LOOP
    CONTINUE WHEN EXISTS (SELECT 1 FROM public.beneficios WHERE id_trabajador = r.id_trabajador AND tipo = p_tipo
                          AND periodo_desde = v_desde AND estado <> 'ANULADO');
    v_dias := app_private.dias_beneficio(r.id_trabajador, v_desde, v_hasta, p_tipo = 'GRATIFICACION');
    CONTINUE WHEN v_dias < 30;
    d := CASE WHEN p_tipo = 'CTS' THEN app_private.armar_cts(r.id_trabajador, v_desde, v_hasta, v_dias)
              ELSE app_private.armar_gratificacion(r.id_trabajador, v_desde, v_hasta, v_dias) END;
    CONTINUE WHEN coalesce((d->>'total')::numeric, 0) <= 0;
    INSERT INTO public.beneficios (id_empresa, id_trabajador, tipo, periodo_desde, periodo_hasta, dias_computables, monto, detalle, creado_por)
    VALUES (p_id_empresa, r.id_trabajador, p_tipo, v_desde, v_hasta, v_dias, (d->>'total')::numeric, d, v_actor)
    RETURNING id_beneficio INTO v_id;
    INSERT INTO app_private.auditoria_beneficios (id_empresa, id_registro, accion, ejecutado_por, detalle)
    VALUES (p_id_empresa, v_id, 'CALCULAR', v_actor, d);
    n := n + 1;
  END LOOP;
  IF n = 0 THEN RAISE EXCEPTION 'No hay trabajadores con derecho pendiente de calcular en ese periodo' USING ERRCODE = '22023'; END IF;
  RETURN n;
END;
$fn$;

-- Bloquea la fila y comprueba permisos antes de cambiar un beneficio no pagado.
CREATE OR REPLACE FUNCTION app_private.tomar_beneficio(p_id uuid, p_roles text[])
RETURNS public.beneficios LANGUAGE plpgsql SET search_path TO '' AS $fn$
DECLARE b public.beneficios;
BEGIN
  SELECT * INTO b FROM public.beneficios WHERE id_beneficio = p_id FOR UPDATE;
  PERFORM app_private.exigir_rol(b.id_empresa, p_roles, 'Su rol no permite cambiar este beneficio');
  IF b.estado = 'PAGADO' THEN RAISE EXCEPTION 'El beneficio ya está pagado y no se puede modificar' USING ERRCODE = '55000'; END IF;
  IF b.estado = 'ANULADO' THEN RAISE EXCEPTION 'El beneficio fue eliminado' USING ERRCODE = '55000'; END IF;
  RETURN b;
END;
$fn$;

-- HU036, HU040, HU048: días computables, banco del depósito u observación. Cambiar días recalcula el monto.
CREATE OR REPLACE FUNCTION public.modificar_beneficio(p_id uuid, p_dias int, p_banco text, p_observacion text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $fn$
DECLARE b public.beneficios; d jsonb;
BEGIN
  b := app_private.tomar_beneficio(p_id, ARRAY['DUENO','CONTADOR']);
  d := b.detalle;
  IF b.tipo <> 'LIQUIDACION' AND p_dias IS NOT NULL AND p_dias <> b.dias_computables THEN
    IF p_dias NOT BETWEEN 1 AND 180 THEN RAISE EXCEPTION 'Los días computables van de 1 a 180' USING ERRCODE = '22023'; END IF;
    d := CASE WHEN b.tipo = 'CTS' THEN app_private.armar_cts(b.id_trabajador, b.periodo_desde, b.periodo_hasta, p_dias)
              ELSE app_private.armar_gratificacion(b.id_trabajador, b.periodo_desde, b.periodo_hasta, p_dias) END;
  END IF;
  UPDATE public.beneficios SET detalle = d, monto = (d->>'total')::numeric,
    dias_computables = CASE WHEN b.tipo = 'LIQUIDACION' THEN dias_computables ELSE coalesce(p_dias, dias_computables) END,
    banco = coalesce(left(trim(p_banco), 40), banco), observacion = coalesce(left(trim(p_observacion), 200), observacion)
  WHERE id_beneficio = p_id;
  INSERT INTO app_private.auditoria_beneficios (id_empresa, id_registro, accion, ejecutado_por, detalle)
  VALUES (b.id_empresa, p_id, 'MODIFICAR', auth.uid(), jsonb_build_object('antes', to_jsonb(b)));
  RETURN true;
END;
$fn$;

-- HU037, HU041, HU049: eliminación lógica.
CREATE OR REPLACE FUNCTION public.eliminar_beneficio(p_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $fn$
DECLARE b public.beneficios;
BEGIN
  b := app_private.tomar_beneficio(p_id, ARRAY['DUENO','CONTADOR']);
  UPDATE public.beneficios SET estado = 'ANULADO' WHERE id_beneficio = p_id;
  INSERT INTO app_private.auditoria_beneficios (id_empresa, id_registro, accion, ejecutado_por, detalle)
  VALUES (b.id_empresa, p_id, 'ELIMINAR', auth.uid(), to_jsonb(b));
  RETURN true;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.pagar_beneficio(p_id uuid, p_fecha date)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $fn$
DECLARE b public.beneficios;
BEGIN
  b := app_private.tomar_beneficio(p_id, ARRAY['DUENO']);
  IF p_fecha IS NULL OR p_fecha > current_date OR p_fecha < b.periodo_desde THEN
    RAISE EXCEPTION 'Elija una fecha de pago válida' USING ERRCODE = '22023';
  END IF;
  UPDATE public.beneficios SET estado = 'PAGADO', fecha_pago = p_fecha WHERE id_beneficio = p_id;
  INSERT INTO app_private.auditoria_beneficios (id_empresa, id_registro, accion, ejecutado_por, detalle)
  VALUES (b.id_empresa, p_id, 'PAGAR', auth.uid(), jsonb_build_object('fecha_pago', p_fecha, 'monto', b.monto));
  RETURN true;
END;
$fn$;

-- HU043: días ganados a la fecha, gozados y saldo.
CREATE OR REPLACE FUNCTION app_private.saldo_vacaciones(p_id_trabajador uuid, p_corte date, p_excluir uuid DEFAULT NULL)
RETURNS TABLE (anuales int, ganados numeric, gozados int, saldo numeric)
LANGUAGE sql STABLE SET search_path TO '' AS $fn$
  WITH t AS (SELECT * FROM public.trabajadores WHERE id_trabajador = p_id_trabajador),
  a AS (SELECT CASE WHEN (SELECT regimen_trabajador FROM public.historial_laboral WHERE id_trabajador = p_id_trabajador
                          ORDER BY vigente_desde DESC LIMIT 1) = 'GENERAL_728' THEN 30 ELSE 15 END AS d),
  m AS (SELECT greatest(0, extract(year FROM x.e)::int * 12 + extract(month FROM x.e)::int) AS meses
        FROM t, LATERAL (SELECT age((least(p_corte, coalesce(t.fecha_cese, p_corte)) + 1)::timestamp, t.fecha_ingreso::timestamp) AS e) x),
  g AS (SELECT coalesce(sum(dias), 0)::int AS usados FROM public.vacaciones
        WHERE id_trabajador = p_id_trabajador AND estado = 'PROGRAMADA' AND id_vacacion IS DISTINCT FROM p_excluir)
  SELECT a.d, round(a.d * m.meses / 12.0, 2), g.usados, round(a.d * m.meses / 12.0, 2) - g.usados FROM a, m, g
$fn$;

CREATE OR REPLACE FUNCTION public.saldos_vacaciones(p_id_empresa uuid)
RETURNS TABLE (id_trabajador uuid, ganados numeric, gozados int, saldo numeric)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $fn$
BEGIN
  PERFORM app_private.exigir_rol(p_id_empresa, ARRAY['DUENO','RRHH','CONTADOR'], 'Su rol no permite ver vacaciones');
  RETURN QUERY SELECT t.id_trabajador, s.ganados, s.gozados, s.saldo
  FROM public.trabajadores t CROSS JOIN LATERAL app_private.saldo_vacaciones(t.id_trabajador, current_date) s
  WHERE t.id_empresa = p_id_empresa;
END;
$fn$;

-- HU042 y HU044: registrar (p_id nulo) o cambiar las fechas de unas vacaciones que no han empezado.
CREATE OR REPLACE FUNCTION public.guardar_vacaciones(p_id uuid, p_id_trabajador uuid, p_inicio date, p_dias int, p_adelanto boolean DEFAULT false)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $fn$
DECLARE v_actor uuid; t public.trabajadores; v public.vacaciones; s record; v_fin date; v_id uuid := p_id; v_trab uuid := p_id_trabajador;
BEGIN
  IF p_id IS NOT NULL THEN
    SELECT * INTO v FROM public.vacaciones WHERE id_vacacion = p_id AND estado = 'PROGRAMADA' FOR UPDATE;
    v_trab := v.id_trabajador;
  END IF;
  SELECT * INTO t FROM public.trabajadores WHERE id_trabajador = v_trab FOR UPDATE;
  v_actor := app_private.exigir_rol(t.id_empresa, ARRAY['DUENO','RRHH'], 'Solo el dueño o RR. HH. registran vacaciones');
  IF p_id IS NOT NULL AND v.fecha_inicio <= current_date THEN
    RAISE EXCEPTION 'Esas vacaciones ya empezaron y no se pueden cambiar' USING ERRCODE = '55000';
  END IF;
  SELECT * INTO s FROM app_private.saldo_vacaciones(v_trab, p_inicio, p_id);
  IF p_inicio IS NULL OR p_dias IS NULL OR p_dias < 1 OR p_dias > s.anuales THEN
    RAISE EXCEPTION 'Elija una fecha y entre 1 y % días', s.anuales USING ERRCODE = '22023';
  END IF;
  v_fin := p_inicio + p_dias - 1;
  IF p_inicio < t.fecha_ingreso OR (t.fecha_cese IS NOT NULL AND v_fin > t.fecha_cese) THEN
    RAISE EXCEPTION 'Las fechas están fuera del tiempo de trabajo' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (SELECT 1 FROM public.vacaciones WHERE id_trabajador = v_trab AND estado = 'PROGRAMADA'
             AND id_vacacion IS DISTINCT FROM p_id AND fecha_inicio <= v_fin AND fecha_fin >= p_inicio) THEN
    RAISE EXCEPTION 'Ya tiene vacaciones en esas fechas' USING ERRCODE = '23505';
  END IF;
  IF p_dias > s.saldo AND NOT coalesce(p_adelanto, false) THEN
    RAISE EXCEPTION 'El saldo no alcanza. Marque adelanto si lo acordaron por escrito' USING ERRCODE = '22023';
  END IF;
  IF p_id IS NULL THEN
    INSERT INTO public.vacaciones (id_empresa, id_trabajador, fecha_inicio, fecha_fin, dias, adelanto, creado_por)
    VALUES (t.id_empresa, v_trab, p_inicio, v_fin, p_dias, p_dias > s.saldo, v_actor) RETURNING id_vacacion INTO v_id;
  ELSE
    UPDATE public.vacaciones SET fecha_inicio = p_inicio, fecha_fin = v_fin, dias = p_dias, adelanto = p_dias > s.saldo WHERE id_vacacion = p_id;
  END IF;
  INSERT INTO app_private.auditoria_beneficios (id_empresa, id_registro, accion, ejecutado_por, detalle)
  VALUES (t.id_empresa, v_id, CASE WHEN p_id IS NULL THEN 'VACACIONES' ELSE 'CAMBIAR_VACACIONES' END, v_actor,
          jsonb_build_object('inicio', p_inicio, 'dias', p_dias));
  RETURN v_id;
END;
$fn$;

-- HU045
CREATE OR REPLACE FUNCTION public.eliminar_vacaciones(p_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $fn$
DECLARE v public.vacaciones; v_actor uuid;
BEGIN
  SELECT * INTO v FROM public.vacaciones WHERE id_vacacion = p_id AND estado = 'PROGRAMADA' FOR UPDATE;
  v_actor := app_private.exigir_rol(v.id_empresa, ARRAY['DUENO','RRHH'], 'Solo el dueño o RR. HH. registran vacaciones');
  IF v.fecha_inicio <= current_date THEN
    RAISE EXCEPTION 'Esas vacaciones ya empezaron y no se pueden cambiar' USING ERRCODE = '55000';
  END IF;
  UPDATE public.vacaciones SET estado = 'ANULADA' WHERE id_vacacion = p_id;
  INSERT INTO app_private.auditoria_beneficios (id_empresa, id_registro, accion, ejecutado_por, detalle)
  VALUES (v.id_empresa, p_id, 'ELIMINAR_VACACIONES', v_actor, to_jsonb(v));
  RETURN true;
END;
$fn$;

-- HU046: liquidación del trabajador cesado. No calcula retención de quinta: la revisa el contador.
CREATE OR REPLACE FUNCTION public.calcular_liquidacion(p_id_trabajador uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $fn$
DECLARE
  v_actor uuid; t public.trabajadores; h public.historial_laboral; r record; s record; pen record;
  v_mes date; v_g_desde date; v_c_desde date; v_dias_mes int; v_sueldo numeric := 0; v_vac numeric; v_dvac numeric;
  g jsonb := '{"total":0}'; c jsonb := '{"total":0}'; d jsonb; v_id uuid; v_total numeric; v_desc numeric := 0;
BEGIN
  SELECT * INTO t FROM public.trabajadores WHERE id_trabajador = p_id_trabajador FOR UPDATE;
  v_actor := app_private.exigir_rol(t.id_empresa, ARRAY['DUENO','CONTADOR'], 'Solo el dueño o el contador calculan los beneficios');
  IF t.fecha_cese IS NULL THEN RAISE EXCEPTION 'Primero registre el cese del trabajador' USING ERRCODE = '22023'; END IF;
  IF EXISTS (SELECT 1 FROM public.beneficios WHERE id_trabajador = p_id_trabajador AND tipo = 'LIQUIDACION' AND estado <> 'ANULADO') THEN
    RAISE EXCEPTION 'Ese trabajador ya tiene una liquidación' USING ERRCODE = '23505';
  END IF;
  v_mes := date_trunc('month', t.fecha_cese)::date;
  SELECT * INTO h FROM public.historial_laboral WHERE id_trabajador = p_id_trabajador AND vigente_desde <= t.fecha_cese ORDER BY vigente_desde DESC LIMIT 1;
  SELECT * INTO r FROM app_private.remuneracion_computable(p_id_trabajador, (v_mes - interval '5 months')::date, t.fecha_cese);
  -- Sueldo del mes del cese, si no se pagó ya en una planilla aprobada.
  IF NOT EXISTS (SELECT 1 FROM public.planillas p JOIN public.detalle_planilla x USING (id_planilla)
                 WHERE x.id_trabajador = p_id_trabajador AND p.periodo = v_mes AND p.estado <> 'BORRADOR') THEN
    v_dias_mes := app_private.dias_del_mes(v_mes, t.fecha_ingreso, t.fecha_cese);
    v_sueldo := round((r.basico + r.asignacion) * v_dias_mes / 30, 2);
  END IF;
  SELECT * INTO s FROM app_private.saldo_vacaciones(p_id_trabajador, t.fecha_cese);
  v_dvac := greatest(s.saldo, 0);
  IF r.regimen = 'MICRO_REMYPE' OR r.regimen = 'PEQUENA_REMYPE' OR r.regimen = 'GENERAL_728' THEN
    v_vac := round((r.basico + r.asignacion + r.variable) * v_dvac / 30, 2);
  END IF;
  -- Gratificación y CTS truncas del semestre en curso, si aún no se registraron.
  v_g_desde := make_date(extract(year FROM t.fecha_cese)::int, CASE WHEN extract(month FROM t.fecha_cese) <= 6 THEN 1 ELSE 7 END, 1);
  IF NOT EXISTS (SELECT 1 FROM public.beneficios WHERE id_trabajador = p_id_trabajador AND tipo = 'GRATIFICACION' AND periodo_desde = v_g_desde AND estado <> 'ANULADO') THEN
    g := app_private.armar_gratificacion(p_id_trabajador, v_g_desde, t.fecha_cese,
           app_private.dias_beneficio(p_id_trabajador, v_g_desde, v_mes, true));
  END IF;
  v_c_desde := CASE WHEN extract(month FROM t.fecha_cese) BETWEEN 5 AND 10 THEN make_date(extract(year FROM t.fecha_cese)::int, 5, 1)
    ELSE make_date(extract(year FROM t.fecha_cese)::int - CASE WHEN extract(month FROM t.fecha_cese) <= 4 THEN 1 ELSE 0 END, 11, 1) END;
  IF NOT EXISTS (SELECT 1 FROM public.beneficios WHERE id_trabajador = p_id_trabajador AND tipo = 'CTS' AND periodo_desde = v_c_desde AND estado <> 'ANULADO') THEN
    c := app_private.armar_cts(p_id_trabajador, v_c_desde, t.fecha_cese,
           app_private.dias_beneficio(p_id_trabajador, v_c_desde, v_mes, false));
  END IF;
  -- Pensión solo sobre sueldo y vacaciones.
  IF v_sueldo + v_vac > 0 THEN
    SELECT * INTO STRICT pen FROM public.calcular_pension_periodo(v_sueldo + v_vac, v_mes, h.sistema_pension, h.codigo_afp,
      CASE h.tipo_comision WHEN 'MIXTA' THEN 'SALDO' ELSE h.tipo_comision END);
    v_desc := pen.descuento_total;
  END IF;
  v_total := v_sueldo + v_vac + (g->>'total')::numeric + (c->>'total')::numeric - v_desc;
  d := jsonb_build_object('regimen', r.regimen, 'motivo', t.motivo_cese, 'sueldo_pendiente', v_sueldo, 'dias_vacaciones', v_dvac,
    'vacaciones', v_vac, 'gratificacion', g->'total', 'cts', c->'total', 'descuento_pension', v_desc, 'total', v_total);
  INSERT INTO public.beneficios (id_empresa, id_trabajador, tipo, periodo_desde, periodo_hasta, dias_computables, monto, detalle, creado_por)
  VALUES (t.id_empresa, p_id_trabajador, 'LIQUIDACION', t.fecha_ingreso, t.fecha_cese, 0, v_total, d, v_actor) RETURNING id_beneficio INTO v_id;
  INSERT INTO app_private.auditoria_beneficios (id_empresa, id_registro, accion, ejecutado_por, detalle)
  VALUES (t.id_empresa, v_id, 'LIQUIDAR', v_actor, d);
  RETURN v_id;
END;
$fn$;

REVOKE ALL ON FUNCTION public.calcular_beneficios(uuid,text,int,int), public.modificar_beneficio(uuid,int,text,text),
  public.eliminar_beneficio(uuid), public.pagar_beneficio(uuid,date), public.saldos_vacaciones(uuid),
  public.guardar_vacaciones(uuid,uuid,date,int,boolean), public.eliminar_vacaciones(uuid), public.calcular_liquidacion(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.calcular_beneficios(uuid,text,int,int), public.modificar_beneficio(uuid,int,text,text),
  public.eliminar_beneficio(uuid), public.pagar_beneficio(uuid,date), public.saldos_vacaciones(uuid),
  public.guardar_vacaciones(uuid,uuid,date,int,boolean), public.eliminar_vacaciones(uuid), public.calcular_liquidacion(uuid) TO authenticated;

-- Corrección del Sprint 3: las gratificaciones ya pagadas en el año cuentan para la renta de quinta.
CREATE OR REPLACE FUNCTION app_private.calcular_detalle_planilla(p_id_planilla uuid, p_id_trabajador uuid)
RETURNS void LANGUAGE plpgsql SET search_path TO '' AS $fn$
DECLARE
  pl public.planillas; t public.trabajadores; h public.historial_laboral; pen record;
  v_ini date; v_fin date; v_mes int; v_dias int;
  v_rmv numeric; v_uit numeric; v_fam numeric; v_he25 numeric; v_he35 numeric; v_essalud numeric;
  v_ausencias numeric; v_minutos numeric; n25 numeric; n35 numeric; v_bono numeric; v_desc numeric;
  v_basico numeric; v_asignacion numeric; v_hora numeric; m_basico numeric; m_25 numeric; m_35 numeric;
  v_ingresos numeric; v_mensual numeric; v_previos numeric; v_retenido numeric; v_grati numeric;
  v_ordinaria numeric; v_quinta numeric; v_cierre boolean; v_descuentos numeric; v_aporte numeric;
  v_meses_sin_datos int; v_aviso text; v_detalle uuid;
BEGIN
  SELECT * INTO pl FROM public.planillas WHERE id_planilla = p_id_planilla;
  SELECT * INTO t FROM public.trabajadores WHERE id_trabajador = p_id_trabajador;
  v_ini := pl.periodo; v_fin := (v_ini + interval '1 month - 1 day')::date; v_mes := extract(month FROM v_ini);
  -- 1. Parámetros vigentes en el mes
  v_rmv := app_private.parametro_mes('RMV', v_ini);
  v_uit := app_private.parametro_mes('UIT', v_ini);
  v_fam := app_private.parametro_mes('ASIGNACION_FAMILIAR_FRACCION', v_ini);
  v_he25 := app_private.parametro_mes('HORA_EXTRA_1_2', v_ini);
  v_he35 := app_private.parametro_mes('HORA_EXTRA_3_MAS', v_ini);
  v_essalud := app_private.parametro_mes('ESSALUD_TASA', v_ini);
  -- 2. Condiciones vigentes (las últimas del mes) y remuneración por tramos
  SELECT * INTO h FROM public.historial_laboral
  WHERE id_trabajador = p_id_trabajador AND vigente_desde <= v_fin AND (vigente_hasta IS NULL OR vigente_hasta > v_ini)
  ORDER BY vigente_desde DESC LIMIT 1;
  IF h.id_historial IS NULL THEN
    RAISE EXCEPTION '% % no tiene condiciones laborales en el mes', t.nombres, t.apellidos USING ERRCODE = '22023';
  END IF;
  v_dias := app_private.dias_del_mes(v_ini, t.fecha_ingreso, t.fecha_cese);
  SELECT coalesce(sum(x.sueldo_basico / 30 * app_private.dias_del_mes(v_ini, greatest(x.vigente_desde, t.fecha_ingreso),
           least(coalesce(x.vigente_hasta - 1, t.fecha_cese), coalesce(t.fecha_cese, x.vigente_hasta - 1)))), 0)
    INTO v_basico
  FROM public.historial_laboral x
  WHERE x.id_trabajador = p_id_trabajador AND x.vigente_desde <= v_fin AND (x.vigente_hasta IS NULL OR x.vigente_hasta > v_ini);
  -- 3. Novedades del mes
  SELECT coalesce(sum(cantidad) FILTER (WHERE tipo IN ('FALTA','LICENCIA_SIN_GOCE')), 0),
         coalesce(sum(cantidad) FILTER (WHERE tipo = 'TARDANZA'), 0),
         coalesce(sum(cantidad) FILTER (WHERE tipo = 'HORA_EXTRA_25'), 0),
         coalesce(sum(cantidad) FILTER (WHERE tipo = 'HORA_EXTRA_35'), 0),
         coalesce(sum(monto) FILTER (WHERE tipo = 'BONO'), 0),
         coalesce(sum(monto) FILTER (WHERE tipo = 'DESCUENTO'), 0)
    INTO v_ausencias, v_minutos, n25, n35, v_bono, v_desc
  FROM public.novedades WHERE id_trabajador = p_id_trabajador AND periodo = v_ini AND estado = 'VIGENTE';
  v_ausencias := least(v_ausencias, v_dias);
  -- 4. Ingresos
  v_asignacion := CASE WHEN h.regimen_trabajador = 'GENERAL_728' AND t.tiene_hijos AND v_dias > v_ausencias THEN round(v_rmv * v_fam, 2) ELSE 0 END;
  v_hora := (h.sueldo_basico + v_asignacion) / 30 / 8;
  m_basico := round(greatest(CASE WHEN v_ausencias = v_dias THEN 0
                ELSE v_basico - h.sueldo_basico / 30 * v_ausencias - h.sueldo_basico / 30 / 8 / 60 * v_minutos END, 0), 2);
  m_25 := round(v_hora * (1 + v_he25) * n25, 2);
  m_35 := round(v_hora * (1 + v_he35) * n35, 2);
  v_ingresos := m_basico + v_asignacion + m_25 + m_35 + v_bono;
  -- 5. Pensión con las tasas aprobadas del mes
  SELECT * INTO STRICT pen FROM public.calcular_pension_periodo(v_ingresos, v_ini, h.sistema_pension, h.codigo_afp,
    CASE h.tipo_comision WHEN 'MIXTA' THEN 'SALDO' ELSE h.tipo_comision END);
  -- 6. Quinta categoría: lo ya pagado en el año, este mes, los sueldos y las gratificaciones que faltan
  v_cierre := t.fecha_cese IS NOT NULL AND t.fecha_cese <= v_fin;
  v_mensual := h.sueldo_basico + CASE WHEN h.regimen_trabajador = 'GENERAL_728' AND t.tiene_hijos THEN round(v_rmv * v_fam, 2) ELSE 0 END;
  SELECT coalesce((SELECT sum(c.monto) FROM public.planillas p JOIN public.detalle_planilla d USING (id_planilla)
                   JOIN public.detalle_concepto c USING (id_detalle) JOIN public.conceptos_planilla k USING (codigo_concepto)
                   WHERE d.id_trabajador = p_id_trabajador AND p.estado <> 'BORRADOR' AND k.afecto_quinta
                     AND p.periodo >= date_trunc('year', v_ini) AND p.periodo < v_ini), 0)
       + coalesce((SELECT sum(monto) FROM public.novedades WHERE id_trabajador = p_id_trabajador AND estado = 'VIGENTE'
                   AND tipo = 'INGRESO_ANTERIOR' AND periodo >= date_trunc('year', v_ini) AND periodo < v_ini), 0)
       + coalesce((SELECT sum(monto) FROM public.beneficios WHERE id_trabajador = p_id_trabajador AND tipo = 'GRATIFICACION'
                   AND estado = 'PAGADO' AND fecha_pago >= date_trunc('year', v_ini) AND fecha_pago < v_ini), 0)
    INTO v_previos;
  SELECT coalesce((SELECT sum(c.monto) FROM public.planillas p JOIN public.detalle_planilla d USING (id_planilla)
                   JOIN public.detalle_concepto c USING (id_detalle)
                   WHERE d.id_trabajador = p_id_trabajador AND p.estado <> 'BORRADOR' AND c.codigo_concepto = '0605'
                     AND p.periodo >= date_trunc('year', v_ini)
                     AND extract(month FROM p.periodo) <= app_private.mes_tope_retenciones(v_mes) AND p.periodo < v_ini), 0)
       + coalesce((SELECT sum(monto) FROM public.novedades WHERE id_trabajador = p_id_trabajador AND estado = 'VIGENTE'
                   AND tipo = 'RETENCION_ANTERIOR' AND periodo >= date_trunc('year', v_ini) AND periodo < v_ini
                   AND extract(month FROM periodo) <= app_private.mes_tope_retenciones(v_mes)), 0)
    INTO v_retenido;
  v_grati := CASE WHEN v_cierre THEN 0 ELSE app_private.gratificaciones_por_pagar(h.regimen_trabajador, v_mensual, v_ini, t.fecha_ingreso) END;
  v_ordinaria := v_previos + (v_ingresos - v_bono) + CASE WHEN v_cierre THEN 0 ELSE v_mensual * (12 - v_mes) END + v_grati;
  v_quinta := app_private.retencion_quinta(v_mes, v_uit, v_ordinaria, v_bono, v_retenido, v_cierre);
  -- Aviso: meses del año trabajados sin ingresos registrados
  SELECT count(*) INTO v_meses_sin_datos
  FROM generate_series(greatest(date_trunc('year', v_ini)::date, date_trunc('month', t.fecha_ingreso)::date), v_ini - 1, interval '1 month') m
  WHERE NOT EXISTS (SELECT 1 FROM public.planillas p JOIN public.detalle_planilla d USING (id_planilla)
                    WHERE d.id_trabajador = p_id_trabajador AND p.periodo = m::date AND p.estado <> 'BORRADOR')
    AND NOT EXISTS (SELECT 1 FROM public.novedades WHERE id_trabajador = p_id_trabajador AND periodo = m::date
                    AND tipo = 'INGRESO_ANTERIOR' AND estado = 'VIGENTE');
  IF v_meses_sin_datos > 0 THEN
    v_aviso := format('Quinta categoría: faltan los ingresos de %s mes(es) del año. Regístrelos como ingreso anterior.', v_meses_sin_datos);
  END IF;
  -- 7. Neto y aporte del empleador
  v_descuentos := pen.descuento_total + v_quinta + v_desc;
  IF v_descuentos > v_ingresos THEN
    RAISE EXCEPTION 'Los descuentos de % % superan sus ingresos', t.nombres, t.apellidos USING ERRCODE = '22023';
  END IF;
  v_aporte := CASE WHEN h.regimen_trabajador = 'MICRO_REMYPE' THEN 15 ELSE round(greatest(v_ingresos, v_rmv) * v_essalud, 2) END;

  INSERT INTO public.detalle_planilla (id_planilla, id_trabajador, id_historial, regimen_trabajador, sueldo_basico,
    sistema_pension, codigo_afp, tipo_comision, dias_laborados, total_ingresos, total_descuentos, neto_a_pagar,
    aporte_empleador, sustento_quinta, aviso)
  VALUES (p_id_planilla, p_id_trabajador, h.id_historial, h.regimen_trabajador, h.sueldo_basico, h.sistema_pension,
    h.codigo_afp, h.tipo_comision, v_dias - v_ausencias, v_ingresos, v_descuentos, v_ingresos - v_descuentos, v_aporte,
    jsonb_build_object('renta_ordinaria', v_ordinaria, 'extraordinario', v_bono, 'deduccion', 7 * v_uit,
      'impuesto_anual', app_private.impuesto_anual_quinta(v_ordinaria + v_bono, v_uit), 'retenido_descontable', v_retenido), v_aviso)
  RETURNING id_detalle INTO v_detalle;

  INSERT INTO public.detalle_concepto (id_detalle, codigo_concepto, base_calculo, tasa, cantidad, monto)
  SELECT v_detalle, c.codigo, c.base, c.tasa, c.cant, c.monto FROM (VALUES
    ('0121', h.sueldo_basico, NULL::numeric, (v_dias - v_ausencias)::numeric, m_basico),
    ('0201', v_rmv, v_fam, NULL, v_asignacion),
    ('0105', round(v_hora, 2), v_he25, n25, m_25),
    ('0106', round(v_hora, 2), v_he35, n35, m_35),
    ('0306', NULL, NULL, NULL, v_bono),
    ('0607', v_ingresos, CASE WHEN h.sistema_pension = 'ONP' THEN round(pen.aporte_fondo / nullif(v_ingresos, 0), 4) END, NULL,
             CASE WHEN h.sistema_pension = 'ONP' THEN pen.aporte_fondo ELSE 0 END),
    ('0608', v_ingresos, NULL, NULL, CASE WHEN h.sistema_pension = 'AFP' THEN pen.aporte_fondo ELSE 0 END),
    ('0606', v_ingresos, NULL, NULL, pen.prima_seguro),
    ('0601', v_ingresos, NULL, NULL, pen.comision_sueldo),
    ('0605', v_ordinaria + v_bono, NULL, NULL, v_quinta),
    ('0706', NULL, NULL, NULL, v_desc),
    (CASE WHEN h.regimen_trabajador = 'MICRO_REMYPE' THEN 'SIS' ELSE '0804' END,
     CASE WHEN h.regimen_trabajador = 'MICRO_REMYPE' THEN NULL ELSE greatest(v_ingresos, v_rmv) END,
     CASE WHEN h.regimen_trabajador = 'MICRO_REMYPE' THEN NULL ELSE v_essalud END, NULL, v_aporte)
  ) AS c(codigo, base, tasa, cant, monto)
  WHERE c.monto > 0;
END;
$fn$;
COMMIT;
