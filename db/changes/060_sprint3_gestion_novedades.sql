-- Sprint 3 · RF007 Gestión de novedades del mes (HU025–HU028). Reejecutable.
BEGIN;

CREATE OR REPLACE FUNCTION app_private.exigir_rol(p_id_empresa uuid, p_roles text[], p_mensaje text)
RETURNS uuid LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $fn$
DECLARE v_actor uuid := (SELECT auth.uid());
BEGIN
  IF v_actor IS NULL OR p_id_empresa IS NULL OR NOT coalesce(public.mi_rol_en_empresa(p_id_empresa) = ANY (p_roles), false) THEN
    RAISE EXCEPTION '%', p_mensaje USING ERRCODE = '42501';
  END IF;
  IF NOT public.sesion_cumple_mfa() THEN
    RAISE EXCEPTION 'Confirme su segundo factor de autenticación' USING ERRCODE = '42501';
  END IF;
  RETURN v_actor;
END;
$fn$;
REVOKE ALL ON FUNCTION app_private.exigir_rol(uuid, text[], text) FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS public.novedades (
  id_novedad uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  id_empresa uuid NOT NULL REFERENCES public.empresas(id_empresa),
  id_trabajador uuid NOT NULL REFERENCES public.trabajadores(id_trabajador),
  periodo date NOT NULL CHECK (extract(day FROM periodo) = 1),
  tipo varchar(20) NOT NULL CHECK (tipo IN ('FALTA','TARDANZA','HORA_EXTRA_25','HORA_EXTRA_35','LICENCIA_CON_GOCE',
    'LICENCIA_SIN_GOCE','DESCANSO_MEDICO','BONO','DESCUENTO','INGRESO_ANTERIOR','RETENCION_ANTERIOR')),
  cantidad numeric(8,2) CHECK (cantidad > 0),
  monto numeric(10,2) CHECK (monto > 0),
  observacion varchar(200) NOT NULL DEFAULT '',
  estado varchar(10) NOT NULL DEFAULT 'VIGENTE' CHECK (estado IN ('VIGENTE','ANULADA')),
  creado_por uuid NOT NULL REFERENCES auth.users(id),
  fecha_creacion timestamptz NOT NULL DEFAULT clock_timestamp(),
  fecha_modificacion timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK ((tipo IN ('BONO','DESCUENTO','INGRESO_ANTERIOR','RETENCION_ANTERIOR')) = (monto IS NOT NULL)),
  CHECK ((monto IS NULL) = (cantidad IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS novedades_mes ON public.novedades (id_empresa, periodo, id_trabajador);

CREATE TABLE IF NOT EXISTS app_private.auditoria_novedades (
  id_evento uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  id_empresa uuid NOT NULL, id_novedad uuid NOT NULL, id_trabajador uuid NOT NULL,
  accion text NOT NULL CHECK (accion IN ('REGISTRAR','MODIFICAR','ELIMINAR')),
  ejecutado_por uuid NOT NULL REFERENCES auth.users(id),
  antes jsonb, despues jsonb,
  fecha timestamptz NOT NULL DEFAULT clock_timestamp()
);

ALTER TABLE public.novedades ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_private.auditoria_novedades ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.novedades, app_private.auditoria_novedades FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.novedades TO authenticated;
DROP POLICY IF EXISTS novedades_lectura_por_rol ON public.novedades;
CREATE POLICY novedades_lectura_por_rol ON public.novedades FOR SELECT TO authenticated
  USING ((SELECT public.mi_rol_en_empresa(id_empresa)) IN ('DUENO','RRHH','CONTADOR'));
DROP POLICY IF EXISTS exigir_mfa_novedades ON public.novedades;
CREATE POLICY exigir_mfa_novedades ON public.novedades AS RESTRICTIVE FOR ALL TO authenticated USING ((SELECT public.sesion_cumple_mfa()));

-- Reglas comunes de registro y modificación. p_id excluye la propia novedad al modificar.
CREATE OR REPLACE FUNCTION app_private.validar_novedad(
  p_id_trabajador uuid, p_periodo date, p_tipo text, p_cantidad numeric, p_monto numeric, p_id uuid DEFAULT NULL)
RETURNS void LANGUAGE plpgsql STABLE SET search_path TO '' AS $fn$
DECLARE
  t public.trabajadores;
  v_fin date;
  v_dias int; v_usados numeric;
  v_importe boolean := p_tipo IN ('BONO','DESCUENTO','INGRESO_ANTERIOR','RETENCION_ANTERIOR');
BEGIN
  SELECT * INTO t FROM public.trabajadores WHERE id_trabajador = p_id_trabajador;
  IF p_periodo IS NULL OR extract(day FROM p_periodo) <> 1 THEN
    RAISE EXCEPTION 'Elija un mes válido' USING ERRCODE = '22023';
  END IF;
  IF p_tipo IS NULL OR p_tipo NOT IN ('FALTA','TARDANZA','HORA_EXTRA_25','HORA_EXTRA_35','LICENCIA_CON_GOCE',
      'LICENCIA_SIN_GOCE','DESCANSO_MEDICO','BONO','DESCUENTO','INGRESO_ANTERIOR','RETENCION_ANTERIOR') THEN
    RAISE EXCEPTION 'Tipo de novedad no válido' USING ERRCODE = '22023';
  END IF;
  IF (v_importe AND (p_monto IS NULL OR p_monto <= 0 OR p_monto > 1000000 OR p_cantidad IS NOT NULL))
     OR (NOT v_importe AND (p_cantidad IS NULL OR p_cantidad <= 0 OR p_monto IS NOT NULL)) THEN
    RAISE EXCEPTION 'Cantidad o importe no válido' USING ERRCODE = '22023';
  END IF;
  v_fin := (p_periodo + interval '1 month - 1 day')::date;
  -- Lo ganado o retenido antes de usar el sistema no exige haber laborado aquí ese mes.
  IF p_tipo IN ('INGRESO_ANTERIOR','RETENCION_ANTERIOR') THEN RETURN; END IF;
  IF t.fecha_ingreso > v_fin OR (t.fecha_cese IS NOT NULL AND t.fecha_cese < p_periodo) THEN
    RAISE EXCEPTION 'Ese trabajador no laboró en el mes elegido' USING ERRCODE = '22023';
  END IF;
  v_dias := app_private.dias_del_mes(p_periodo, t.fecha_ingreso, t.fecha_cese);
  IF p_tipo IN ('FALTA','LICENCIA_CON_GOCE','LICENCIA_SIN_GOCE','DESCANSO_MEDICO') THEN
    SELECT coalesce(sum(cantidad), 0) INTO v_usados FROM public.novedades
    WHERE id_trabajador = p_id_trabajador AND periodo = p_periodo AND estado = 'VIGENTE'
      AND tipo IN ('FALTA','LICENCIA_CON_GOCE','LICENCIA_SIN_GOCE','DESCANSO_MEDICO')
      AND id_novedad IS DISTINCT FROM p_id;
    IF v_usados + p_cantidad > v_dias THEN
      RAISE EXCEPTION 'Los días de ausencia superan los días que el trabajador laboró en el mes' USING ERRCODE = '22023';
    END IF;
  END IF;
  IF p_tipo = 'DESCANSO_MEDICO' THEN
    SELECT coalesce(sum(cantidad), 0) INTO v_usados FROM public.novedades
    WHERE id_trabajador = p_id_trabajador AND tipo = p_tipo AND estado = 'VIGENTE'
      AND extract(year FROM periodo) = extract(year FROM p_periodo) AND id_novedad IS DISTINCT FROM p_id;
    IF v_usados + p_cantidad > 20 THEN
      RAISE EXCEPTION 'El descanso médico pagado por el empleador llega a 20 días al año; el resto lo subsidia EsSalud' USING ERRCODE = '22023';
    END IF;
  END IF;
  IF p_tipo IN ('HORA_EXTRA_25','HORA_EXTRA_35') AND p_cantidad > 200 THEN
    RAISE EXCEPTION 'Cantidad o importe no válido' USING ERRCODE = '22023';
  END IF;
  IF p_tipo = 'TARDANZA' AND p_cantidad > 14400 THEN
    RAISE EXCEPTION 'Cantidad o importe no válido' USING ERRCODE = '22023';
  END IF;
END;
$fn$;

-- Días computables del mes en base 30 (un mes completo siempre vale 30).
CREATE OR REPLACE FUNCTION app_private.dias_del_mes(p_periodo date, p_desde date, p_hasta date)
RETURNS int LANGUAGE sql IMMUTABLE SET search_path TO '' AS $fn$
  SELECT greatest(0,
      CASE WHEN p_hasta IS NULL OR p_hasta >= (p_periodo + interval '1 month - 1 day')::date THEN 30
           WHEN p_hasta < p_periodo THEN 0
           ELSE least(extract(day FROM p_hasta)::int, 30) END
    - CASE WHEN p_desde <= p_periodo THEN 1
           WHEN p_desde > (p_periodo + interval '1 month - 1 day')::date THEN 31
           ELSE least(extract(day FROM p_desde)::int, 30) END + 1)
$fn$;

CREATE OR REPLACE FUNCTION app_private.tomar_mes(p_id_empresa uuid, p_periodo date)
RETURNS void LANGUAGE sql SET search_path TO '' AS $fn$
  SELECT pg_advisory_xact_lock(hashtextextended(p_id_empresa::text || p_periodo::text, 0))
$fn$;

CREATE OR REPLACE FUNCTION app_private.exigir_mes_abierto(p_id_empresa uuid, p_periodo date)
RETURNS void LANGUAGE plpgsql STABLE SET search_path TO '' AS $fn$
BEGIN
  IF EXISTS (SELECT 1 FROM public.planillas WHERE id_empresa = p_id_empresa AND periodo = p_periodo AND estado <> 'BORRADOR') THEN
    RAISE EXCEPTION 'La planilla de ese mes está aprobada y sus novedades no se pueden cambiar' USING ERRCODE = '55000';
  END IF;
END;
$fn$;

-- HU025
CREATE OR REPLACE FUNCTION public.registrar_novedad(
  p_id_trabajador uuid, p_periodo date, p_tipo text, p_cantidad numeric, p_monto numeric, p_observacion text DEFAULT '')
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $fn$
DECLARE v_empresa uuid; v_actor uuid; v_id uuid;
BEGIN
  SELECT id_empresa INTO v_empresa FROM public.trabajadores WHERE id_trabajador = p_id_trabajador;
  v_actor := app_private.exigir_rol(v_empresa, ARRAY['DUENO','RRHH'], 'Solo el dueño o RR. HH. registran novedades');
  PERFORM app_private.tomar_mes(v_empresa, p_periodo);
  PERFORM app_private.validar_novedad(p_id_trabajador, p_periodo, p_tipo, p_cantidad, p_monto);
  PERFORM app_private.exigir_mes_abierto(v_empresa, p_periodo);
  INSERT INTO public.novedades (id_empresa, id_trabajador, periodo, tipo, cantidad, monto, observacion, creado_por)
  VALUES (v_empresa, p_id_trabajador, p_periodo, p_tipo, p_cantidad, p_monto, left(btrim(coalesce(p_observacion,'')), 200), v_actor)
  RETURNING id_novedad INTO v_id;
  INSERT INTO app_private.auditoria_novedades (id_empresa, id_novedad, id_trabajador, accion, ejecutado_por, despues)
  SELECT v_empresa, v_id, p_id_trabajador, 'REGISTRAR', v_actor, to_jsonb(n) FROM public.novedades n WHERE n.id_novedad = v_id;
  RETURN v_id;
END;
$fn$;

-- HU027
CREATE OR REPLACE FUNCTION public.modificar_novedad(p_id_novedad uuid, p_cantidad numeric, p_monto numeric, p_observacion text DEFAULT '')
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $fn$
DECLARE n public.novedades; v_actor uuid;
BEGIN
  SELECT * INTO n FROM public.novedades WHERE id_novedad = p_id_novedad FOR UPDATE;
  v_actor := app_private.exigir_rol(n.id_empresa, ARRAY['DUENO','RRHH'], 'Solo el dueño o RR. HH. registran novedades');
  IF n.estado <> 'VIGENTE' THEN RAISE EXCEPTION 'La novedad fue eliminada' USING ERRCODE = '22023'; END IF;
  PERFORM app_private.tomar_mes(n.id_empresa, n.periodo);
  PERFORM app_private.exigir_mes_abierto(n.id_empresa, n.periodo);
  PERFORM app_private.validar_novedad(n.id_trabajador, n.periodo, n.tipo, p_cantidad, p_monto, p_id_novedad);
  UPDATE public.novedades SET cantidad = p_cantidad, monto = p_monto,
    observacion = left(btrim(coalesce(p_observacion,'')), 200), fecha_modificacion = clock_timestamp()
  WHERE id_novedad = p_id_novedad;
  INSERT INTO app_private.auditoria_novedades (id_empresa, id_novedad, id_trabajador, accion, ejecutado_por, antes, despues)
  SELECT n.id_empresa, p_id_novedad, n.id_trabajador, 'MODIFICAR', v_actor, to_jsonb(n), to_jsonb(x)
  FROM public.novedades x WHERE x.id_novedad = p_id_novedad;
  RETURN true;
END;
$fn$;

-- HU028 (eliminación lógica)
CREATE OR REPLACE FUNCTION public.eliminar_novedad(p_id_novedad uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $fn$
DECLARE n public.novedades; v_actor uuid;
BEGIN
  SELECT * INTO n FROM public.novedades WHERE id_novedad = p_id_novedad FOR UPDATE;
  v_actor := app_private.exigir_rol(n.id_empresa, ARRAY['DUENO','RRHH'], 'Solo el dueño o RR. HH. registran novedades');
  IF n.estado <> 'VIGENTE' THEN RAISE EXCEPTION 'La novedad fue eliminada' USING ERRCODE = '22023'; END IF;
  PERFORM app_private.tomar_mes(n.id_empresa, n.periodo);
  PERFORM app_private.exigir_mes_abierto(n.id_empresa, n.periodo);
  UPDATE public.novedades SET estado = 'ANULADA', fecha_modificacion = clock_timestamp() WHERE id_novedad = p_id_novedad;
  INSERT INTO app_private.auditoria_novedades (id_empresa, id_novedad, id_trabajador, accion, ejecutado_por, antes)
  VALUES (n.id_empresa, p_id_novedad, n.id_trabajador, 'ELIMINAR', v_actor, to_jsonb(n));
  RETURN true;
END;
$fn$;

REVOKE ALL ON FUNCTION app_private.validar_novedad(uuid,date,text,numeric,numeric,uuid), app_private.dias_del_mes(date,date,date),
  app_private.tomar_mes(uuid,date), app_private.exigir_mes_abierto(uuid,date) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.registrar_novedad(uuid,date,text,numeric,numeric,text), public.modificar_novedad(uuid,numeric,numeric,text),
  public.eliminar_novedad(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.registrar_novedad(uuid,date,text,numeric,numeric,text), public.modificar_novedad(uuid,numeric,numeric,text),
  public.eliminar_novedad(uuid) TO authenticated;
COMMIT;
