-- PlanillaFácil Perú · Sprint 2 · RF005 Gestión de trabajadores (HU017–HU020).
-- Trabajadores REALES de cada empresa, separados de los trabajadores ficticios de la demostración.
-- Lectura: DUENO, RRHH y CONTADOR de la empresa (RLS). REVISOR no ve trabajadores ni sueldos.
-- Escritura: solo DUENO y RRHH, mediante funciones que validan y auditan.
-- Las condiciones (sueldo, cargo, pensión, régimen) se guardan con vigencia en historial_laboral:
-- un cambio crea una nueva versión y cierra la anterior, así las planillas pasadas no cambian.
-- Reejecutable. No modifica las tablas de la demostración.
BEGIN;
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- Protección: si ya existiera otra tabla con el mismo nombre y distinta estructura, no se continúa.
DO $do$
BEGIN
  IF to_regclass('public.trabajadores') IS NOT NULL AND NOT EXISTS (
       SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'trabajadores' AND column_name = 'numero_documento') THEN
    RAISE EXCEPTION 'Ya existe public.trabajadores con otra estructura; revise antes de migrar';
  END IF;
  IF to_regclass('public.historial_laboral') IS NOT NULL AND NOT EXISTS (
       SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'historial_laboral' AND column_name = 'regimen_trabajador') THEN
    RAISE EXCEPTION 'Ya existe public.historial_laboral con otra estructura; revise antes de migrar';
  END IF;
END $do$;

CREATE TABLE IF NOT EXISTS public.trabajadores (
  id_trabajador    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  id_empresa       uuid NOT NULL REFERENCES public.empresas(id_empresa),
  tipo_documento   varchar(3) NOT NULL CHECK (tipo_documento IN ('DNI', 'CE', 'PAS')),
  numero_documento varchar(12) NOT NULL,
  nombres          varchar(100) NOT NULL CHECK (char_length(btrim(nombres)) >= 2),
  apellidos        varchar(100) NOT NULL CHECK (char_length(btrim(apellidos)) >= 2),
  fecha_ingreso    date NOT NULL,
  fecha_cese       date,
  motivo_cese      varchar(60),
  tiene_hijos      boolean NOT NULL DEFAULT false,
  estado           varchar(10) NOT NULL DEFAULT 'ACTIVO' CHECK (estado IN ('ACTIVO', 'BAJA')),
  creado_por       uuid NOT NULL REFERENCES auth.users(id),
  fecha_creacion   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT trabajador_documento_formato CHECK (
    (tipo_documento = 'DNI' AND numero_documento ~ '^[0-9]{8}$') OR
    (tipo_documento IN ('CE', 'PAS') AND numero_documento ~ '^[A-Z0-9]{6,12}$')),
  CONSTRAINT trabajador_cese_coherente CHECK (
    (estado = 'ACTIVO' AND fecha_cese IS NULL) OR (estado = 'BAJA' AND fecha_cese IS NOT NULL AND fecha_cese >= fecha_ingreso)),
  CONSTRAINT trabajador_documento_unico UNIQUE (id_empresa, tipo_documento, numero_documento)
);
CREATE INDEX IF NOT EXISTS ix_trabajadores_empresa ON public.trabajadores (id_empresa, estado);
CREATE INDEX IF NOT EXISTS ix_trabajadores_nombre ON public.trabajadores (id_empresa, lower(apellidos), lower(nombres));

CREATE TABLE IF NOT EXISTS public.historial_laboral (
  id_historial       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  id_trabajador      uuid NOT NULL REFERENCES public.trabajadores(id_trabajador) ON DELETE CASCADE,
  vigente_desde      date NOT NULL,
  vigente_hasta      date,                                   -- NULL = vigente
  regimen_trabajador text NOT NULL CHECK (regimen_trabajador IN ('GENERAL_728', 'MICRO_REMYPE', 'PEQUENA_REMYPE')),
  sueldo_basico      numeric(10,2) NOT NULL CHECK (sueldo_basico > 0),
  sistema_pension    varchar(3) NOT NULL CHECK (sistema_pension IN ('ONP', 'AFP')),
  codigo_afp         varchar(10) CHECK (codigo_afp IN ('HABITAT', 'INTEGRA', 'PRIMA', 'PROFUTURO')),
  tipo_comision      varchar(5) CHECK (tipo_comision IN ('FLUJO', 'MIXTA')),
  cargo              varchar(100) NOT NULL,
  creado_por         uuid NOT NULL REFERENCES auth.users(id),
  fecha_creacion     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT historial_pension_coherente CHECK (
    (sistema_pension = 'ONP' AND codigo_afp IS NULL AND tipo_comision IS NULL) OR
    (sistema_pension = 'AFP' AND codigo_afp IS NOT NULL AND tipo_comision IS NOT NULL)),
  CONSTRAINT historial_fechas CHECK (vigente_hasta IS NULL OR vigente_hasta > vigente_desde),
  CONSTRAINT historial_no_solapar EXCLUDE USING gist (
    id_trabajador WITH =, daterange(vigente_desde, vigente_hasta, '[)') WITH &&)
);
CREATE INDEX IF NOT EXISTS ix_historial_trabajador ON public.historial_laboral (id_trabajador, vigente_desde DESC);

CREATE TABLE IF NOT EXISTS app_private.auditoria_trabajadores (
  id_evento     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  id_empresa    uuid NOT NULL REFERENCES public.empresas(id_empresa),
  id_trabajador uuid NOT NULL,
  accion        text NOT NULL CHECK (accion IN ('REGISTRAR', 'MODIFICAR_CONDICIONES', 'DAR_BAJA')),
  ejecutado_por uuid NOT NULL REFERENCES auth.users(id),
  detalle       jsonb NOT NULL,
  fecha         timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE app_private.auditoria_trabajadores ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app_private.auditoria_trabajadores FROM PUBLIC, anon, authenticated;

-- RLS: solo se leen los trabajadores de las empresas donde el usuario es DUENO, RRHH o CONTADOR.
ALTER TABLE public.trabajadores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.historial_laboral ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.trabajadores, public.historial_laboral FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.trabajadores, public.historial_laboral TO authenticated;

DROP POLICY IF EXISTS trabajadores_lectura_por_rol ON public.trabajadores;
CREATE POLICY trabajadores_lectura_por_rol ON public.trabajadores FOR SELECT TO authenticated
  USING ((SELECT public.mi_rol_en_empresa(id_empresa)) IN ('DUENO', 'RRHH', 'CONTADOR'));
DROP POLICY IF EXISTS historial_lectura_por_rol ON public.historial_laboral;
CREATE POLICY historial_lectura_por_rol ON public.historial_laboral FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.trabajadores t WHERE t.id_trabajador = historial_laboral.id_trabajador
                 AND (SELECT public.mi_rol_en_empresa(t.id_empresa)) IN ('DUENO', 'RRHH', 'CONTADOR')));
-- Mismo criterio del Sprint 1: si el usuario activó el doble factor, exige sesión AAL2.
DROP POLICY IF EXISTS exigir_mfa_trabajadores ON public.trabajadores;
CREATE POLICY exigir_mfa_trabajadores ON public.trabajadores AS RESTRICTIVE FOR ALL TO authenticated
  USING ((SELECT public.sesion_cumple_mfa()));
DROP POLICY IF EXISTS exigir_mfa_historial_laboral ON public.historial_laboral;
CREATE POLICY exigir_mfa_historial_laboral ON public.historial_laboral AS RESTRICTIVE FOR ALL TO authenticated
  USING ((SELECT public.sesion_cumple_mfa()));

-- Régimen del trabajador: si ingresó antes de la inscripción de la empresa en el REMYPE, conserva el régimen general.
CREATE OR REPLACE FUNCTION public.regimen_para_trabajador(p_id_empresa uuid, p_fecha_ingreso date)
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $fn$
  SELECT CASE
    WHEN e.regimen_empresa NOT IN ('MICRO', 'PEQUENA') OR e.fecha_remype IS NULL OR p_fecha_ingreso < e.fecha_remype THEN 'GENERAL_728'
    WHEN e.regimen_empresa = 'MICRO' THEN 'MICRO_REMYPE'
    ELSE 'PEQUENA_REMYPE' END
  FROM public.empresas e WHERE e.id_empresa = p_id_empresa
$fn$;
REVOKE ALL ON FUNCTION public.regimen_para_trabajador(uuid, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.regimen_para_trabajador(uuid, date) TO authenticated;

-- RMV vigente en una fecha (tabla de referencia de parámetros legales).
CREATE OR REPLACE FUNCTION public.rmv_vigente(p_fecha date)
RETURNS numeric
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $fn$
  SELECT valor FROM public.demo_parametros_legales_referencia
  WHERE codigo = 'RMV' AND vigente_desde <= p_fecha AND vigente_hasta > p_fecha
$fn$;
REVOKE ALL ON FUNCTION public.rmv_vigente(date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rmv_vigente(date) TO authenticated;

-- Validaciones comunes de las condiciones laborales.
CREATE OR REPLACE FUNCTION app_private.validar_condiciones(
  p_fecha date, p_sueldo numeric, p_sistema text, p_afp text, p_comision text, p_cargo text)
RETURNS void
LANGUAGE plpgsql STABLE SET search_path TO ''
AS $fn$
DECLARE v_rmv numeric;
BEGIN
  IF p_cargo IS NULL OR char_length(btrim(p_cargo)) NOT BETWEEN 2 AND 100 THEN
    RAISE EXCEPTION 'Indique el cargo' USING ERRCODE = '22023';
  END IF;
  IF p_sistema = 'AFP' AND (p_afp IS NULL OR p_comision IS NULL) THEN
    RAISE EXCEPTION 'Indique la AFP y el tipo de comisión' USING ERRCODE = '22023';
  END IF;
  IF p_sistema NOT IN ('ONP', 'AFP') THEN
    RAISE EXCEPTION 'Sistema de pensión no válido' USING ERRCODE = '22023';
  END IF;
  -- Para fechas antiguas sin RMV registrada (por ejemplo, un ingreso de hace años), se valida contra la RMV de hoy.
  v_rmv := coalesce(public.rmv_vigente(p_fecha), public.rmv_vigente(greatest(p_fecha, current_date)));
  IF v_rmv IS NULL THEN
    RAISE EXCEPTION 'No hay una RMV registrada para %', to_char(p_fecha, 'DD/MM/YYYY') USING ERRCODE = '22023';
  END IF;
  IF p_sueldo IS NULL OR p_sueldo < v_rmv THEN
    RAISE EXCEPTION 'El sueldo no puede ser menor a la RMV (S/ %)', to_char(v_rmv, 'FM9G999D00') USING ERRCODE = '22023';
  END IF;
END;
$fn$;
REVOKE ALL ON FUNCTION app_private.validar_condiciones(date, numeric, text, text, text, text) FROM PUBLIC, anon, authenticated;

-- HU017 · Registrar trabajador
CREATE OR REPLACE FUNCTION public.registrar_trabajador(
  p_id_empresa uuid, p_tipo_documento text, p_numero_documento text, p_nombres text, p_apellidos text,
  p_fecha_ingreso date, p_tiene_hijos boolean, p_cargo text, p_sueldo numeric,
  p_sistema_pension text, p_codigo_afp text DEFAULT NULL, p_tipo_comision text DEFAULT NULL)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $fn$
DECLARE
  v_actor uuid := (SELECT auth.uid());
  v_doc text := upper(btrim(coalesce(p_numero_documento, '')));
  v_regimen text;
  v_id uuid;
  v_afp text := CASE WHEN p_sistema_pension = 'AFP' THEN p_codigo_afp END;
  v_com text := CASE WHEN p_sistema_pension = 'AFP' THEN p_tipo_comision END;
BEGIN
  IF v_actor IS NULL OR public.mi_rol_en_empresa(p_id_empresa) NOT IN ('DUENO', 'RRHH')
     OR public.mi_rol_en_empresa(p_id_empresa) IS NULL THEN
    RAISE EXCEPTION 'Solo el dueño o RR. HH. registran trabajadores' USING ERRCODE = '42501';
  END IF;
  IF p_fecha_ingreso IS NULL OR p_fecha_ingreso > current_date + 31 THEN
    RAISE EXCEPTION 'Fecha de ingreso no válida' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (SELECT 1 FROM public.trabajadores WHERE id_empresa = p_id_empresa
             AND tipo_documento = p_tipo_documento AND numero_documento = v_doc) THEN
    RAISE EXCEPTION 'El documento ya está registrado en esta empresa' USING ERRCODE = '23505';
  END IF;
  PERFORM app_private.validar_condiciones(p_fecha_ingreso, p_sueldo, p_sistema_pension, v_afp, v_com, p_cargo);
  v_regimen := public.regimen_para_trabajador(p_id_empresa, p_fecha_ingreso);
  INSERT INTO public.trabajadores (id_empresa, tipo_documento, numero_documento, nombres, apellidos,
                                   fecha_ingreso, tiene_hijos, creado_por)
  VALUES (p_id_empresa, p_tipo_documento, v_doc, initcap(btrim(p_nombres)), initcap(btrim(p_apellidos)),
          p_fecha_ingreso, coalesce(p_tiene_hijos, false), v_actor)
  RETURNING id_trabajador INTO v_id;
  INSERT INTO public.historial_laboral (id_trabajador, vigente_desde, regimen_trabajador, sueldo_basico,
                                        sistema_pension, codigo_afp, tipo_comision, cargo, creado_por)
  VALUES (v_id, p_fecha_ingreso, v_regimen, round(p_sueldo, 2), p_sistema_pension, v_afp, v_com, btrim(p_cargo), v_actor);
  INSERT INTO app_private.auditoria_trabajadores (id_empresa, id_trabajador, accion, ejecutado_por, detalle)
  VALUES (p_id_empresa, v_id, 'REGISTRAR', v_actor, jsonb_build_object(
    'documento', p_tipo_documento || ' ' || v_doc, 'regimen', v_regimen, 'sueldo', round(p_sueldo, 2),
    'sistema_pension', p_sistema_pension, 'codigo_afp', v_afp));
  RETURN v_id;
EXCEPTION WHEN unique_violation THEN
  RAISE EXCEPTION 'El documento ya está registrado en esta empresa' USING ERRCODE = '23505';
WHEN check_violation THEN
  RAISE EXCEPTION 'Revise el documento y los datos del trabajador' USING ERRCODE = '22023';
END;
$fn$;
REVOKE ALL ON FUNCTION public.registrar_trabajador(uuid, text, text, text, text, date, boolean, text, numeric, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.registrar_trabajador(uuid, text, text, text, text, date, boolean, text, numeric, text, text, text) TO authenticated;

-- HU019 · Modificar sueldo, cargo o sistema de pensión desde una fecha (nueva versión del historial)
CREATE OR REPLACE FUNCTION public.modificar_condiciones_trabajador(
  p_id_trabajador uuid, p_vigente_desde date, p_cargo text, p_sueldo numeric,
  p_sistema_pension text, p_codigo_afp text DEFAULT NULL, p_tipo_comision text DEFAULT NULL)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $fn$
DECLARE
  v_actor uuid := (SELECT auth.uid());
  t public.trabajadores;
  v_actual public.historial_laboral;
  v_id uuid;
  v_afp text := CASE WHEN p_sistema_pension = 'AFP' THEN p_codigo_afp END;
  v_com text := CASE WHEN p_sistema_pension = 'AFP' THEN p_tipo_comision END;
BEGIN
  SELECT * INTO t FROM public.trabajadores WHERE id_trabajador = p_id_trabajador FOR UPDATE;
  IF v_actor IS NULL OR t.id_trabajador IS NULL OR coalesce(public.mi_rol_en_empresa(t.id_empresa), '') NOT IN ('DUENO', 'RRHH') THEN
    RAISE EXCEPTION 'Solo el dueño o RR. HH. modifican trabajadores' USING ERRCODE = '42501';
  END IF;
  IF t.estado <> 'ACTIVO' THEN
    RAISE EXCEPTION 'El trabajador está de baja' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO v_actual FROM public.historial_laboral
  WHERE id_trabajador = p_id_trabajador AND vigente_hasta IS NULL;
  IF p_vigente_desde IS NULL OR p_vigente_desde <= v_actual.vigente_desde OR p_vigente_desde > current_date + 366 THEN
    RAISE EXCEPTION 'La fecha del cambio debe ser posterior al %', to_char(v_actual.vigente_desde, 'DD/MM/YYYY') USING ERRCODE = '22023';
  END IF;
  PERFORM app_private.validar_condiciones(p_vigente_desde, p_sueldo, p_sistema_pension, v_afp, v_com, p_cargo);
  UPDATE public.historial_laboral SET vigente_hasta = p_vigente_desde WHERE id_historial = v_actual.id_historial;
  INSERT INTO public.historial_laboral (id_trabajador, vigente_desde, regimen_trabajador, sueldo_basico,
                                        sistema_pension, codigo_afp, tipo_comision, cargo, creado_por)
  VALUES (p_id_trabajador, p_vigente_desde, v_actual.regimen_trabajador, round(p_sueldo, 2), p_sistema_pension,
          v_afp, v_com, btrim(p_cargo), v_actor)
  RETURNING id_historial INTO v_id;
  INSERT INTO app_private.auditoria_trabajadores (id_empresa, id_trabajador, accion, ejecutado_por, detalle)
  VALUES (t.id_empresa, p_id_trabajador, 'MODIFICAR_CONDICIONES', v_actor, jsonb_build_object(
    'desde', p_vigente_desde,
    'antes', jsonb_build_object('sueldo', v_actual.sueldo_basico, 'cargo', v_actual.cargo, 'sistema_pension', v_actual.sistema_pension, 'codigo_afp', v_actual.codigo_afp),
    'despues', jsonb_build_object('sueldo', round(p_sueldo, 2), 'cargo', btrim(p_cargo), 'sistema_pension', p_sistema_pension, 'codigo_afp', v_afp)));
  RETURN v_id;
END;
$fn$;
REVOKE ALL ON FUNCTION public.modificar_condiciones_trabajador(uuid, date, text, numeric, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.modificar_condiciones_trabajador(uuid, date, text, numeric, text, text, text) TO authenticated;

-- HU020 · Dar de baja a un trabajador cesado (no se borra: queda en estado BAJA con su historial)
CREATE OR REPLACE FUNCTION public.dar_baja_trabajador(p_id_trabajador uuid, p_fecha_cese date, p_motivo text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $fn$
DECLARE
  v_actor uuid := (SELECT auth.uid());
  t public.trabajadores;
  v_actual public.historial_laboral;
BEGIN
  SELECT * INTO t FROM public.trabajadores WHERE id_trabajador = p_id_trabajador FOR UPDATE;
  IF v_actor IS NULL OR t.id_trabajador IS NULL OR coalesce(public.mi_rol_en_empresa(t.id_empresa), '') NOT IN ('DUENO', 'RRHH') THEN
    RAISE EXCEPTION 'Solo el dueño o RR. HH. dan de baja a trabajadores' USING ERRCODE = '42501';
  END IF;
  IF t.estado = 'BAJA' THEN
    RAISE EXCEPTION 'El trabajador ya está de baja' USING ERRCODE = '22023';
  END IF;
  IF p_motivo NOT IN ('RENUNCIA', 'TERMINO_CONTRATO', 'DESPIDO', 'MUTUO_DISENSO', 'OTRO') THEN
    RAISE EXCEPTION 'Motivo de cese no válido' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO v_actual FROM public.historial_laboral WHERE id_trabajador = p_id_trabajador AND vigente_hasta IS NULL;
  IF p_fecha_cese IS NULL OR p_fecha_cese < v_actual.vigente_desde OR p_fecha_cese > current_date + 31 THEN
    RAISE EXCEPTION 'La fecha de cese no es válida' USING ERRCODE = '22023';
  END IF;
  UPDATE public.trabajadores SET estado = 'BAJA', fecha_cese = p_fecha_cese, motivo_cese = p_motivo
  WHERE id_trabajador = p_id_trabajador;
  -- El último día trabajado es la fecha de cese: la versión vigente termina al día siguiente.
  UPDATE public.historial_laboral SET vigente_hasta = p_fecha_cese + 1 WHERE id_historial = v_actual.id_historial;
  INSERT INTO app_private.auditoria_trabajadores (id_empresa, id_trabajador, accion, ejecutado_por, detalle)
  VALUES (t.id_empresa, p_id_trabajador, 'DAR_BAJA', v_actor, jsonb_build_object('fecha_cese', p_fecha_cese, 'motivo', p_motivo));
  RETURN true;
END;
$fn$;
REVOKE ALL ON FUNCTION public.dar_baja_trabajador(uuid, date, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.dar_baja_trabajador(uuid, date, text) TO authenticated;

COMMIT;
