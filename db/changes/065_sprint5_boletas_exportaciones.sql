-- Sprint 5 · Boletas de pago y archivos para declarar (HU050–HU058). Reejecutable.
-- La boleta lleva una huella SHA-256 de su contenido. No es una firma digital con certificado.
BEGIN;

CREATE TABLE IF NOT EXISTS public.datos_pago_trabajador (
  id_trabajador uuid PRIMARY KEY REFERENCES public.trabajadores(id_trabajador) ON DELETE CASCADE,
  id_empresa uuid NOT NULL REFERENCES public.empresas(id_empresa),
  banco varchar(40) NOT NULL DEFAULT '',
  cuenta varchar(20) NOT NULL DEFAULT '' CHECK (cuenta ~ '^[0-9-]*$'),
  cuspp varchar(12) NOT NULL DEFAULT '' CHECK (cuspp ~ '^[A-Z0-9]*$'),
  celular varchar(9) NOT NULL DEFAULT '' CHECK (celular ~ '^(9[0-9]{8})?$'),
  correo varchar(120) NOT NULL DEFAULT '' CHECK (correo = '' OR correo ~ '^[^@\s;]+@[^@\s;]+\.[^@\s;]+$')
);

CREATE TABLE IF NOT EXISTS public.boletas (
  id_boleta uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  id_empresa uuid NOT NULL REFERENCES public.empresas(id_empresa),
  id_detalle uuid NOT NULL REFERENCES public.detalle_planilla(id_detalle),
  id_trabajador uuid NOT NULL REFERENCES public.trabajadores(id_trabajador),
  periodo date NOT NULL,
  contenido jsonb NOT NULL,
  hash_sha256 char(64) NOT NULL,
  estado varchar(10) NOT NULL DEFAULT 'EMITIDA' CHECK (estado IN ('EMITIDA','ENVIADA','ANULADA')),
  rectifica_a uuid REFERENCES public.boletas(id_boleta),
  motivo varchar(200) NOT NULL DEFAULT '',
  canal_envio varchar(10) CHECK (canal_envio IN ('EMAIL','WHATSAPP')),
  fecha_envio timestamptz,
  fecha_acuse timestamptz,
  token_hash char(64) UNIQUE,
  token_vence timestamptz,
  intentos_fallidos smallint NOT NULL DEFAULT 0,
  emitida_por uuid NOT NULL REFERENCES auth.users(id),
  fecha_emision timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE UNIQUE INDEX IF NOT EXISTS boleta_vigente_unica ON public.boletas (id_detalle) WHERE estado <> 'ANULADA';

CREATE TABLE IF NOT EXISTS public.exportaciones (
  id_exportacion uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  id_empresa uuid NOT NULL REFERENCES public.empresas(id_empresa),
  id_planilla uuid NOT NULL REFERENCES public.planillas(id_planilla),
  tipo varchar(10) NOT NULL CHECK (tipo IN ('PLAME_REM','PLAME_JOR','AFPNET','BANCO')),
  nombre_archivo varchar(60) NOT NULL,
  contenido text NOT NULL,
  filas int NOT NULL,
  estado varchar(8) NOT NULL DEFAULT 'VIGENTE' CHECK (estado IN ('VIGENTE','ANULADA')),
  generado_por uuid NOT NULL REFERENCES auth.users(id),
  fecha timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS app_private.auditoria_boletas (
  id_evento uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  id_empresa uuid NOT NULL, id_registro uuid NOT NULL,
  accion text NOT NULL, ejecutado_por uuid NOT NULL REFERENCES auth.users(id),
  detalle jsonb NOT NULL DEFAULT '{}', fecha timestamptz NOT NULL DEFAULT clock_timestamp()
);

ALTER TABLE public.datos_pago_trabajador ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.boletas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exportaciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_private.auditoria_boletas ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.datos_pago_trabajador, public.boletas, public.exportaciones, app_private.auditoria_boletas
  FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.datos_pago_trabajador, public.exportaciones TO authenticated;
-- La huella del enlace no se expone.
GRANT SELECT (id_boleta, id_empresa, id_detalle, id_trabajador, periodo, contenido, hash_sha256, estado, rectifica_a,
  motivo, canal_envio, fecha_envio, fecha_acuse, fecha_emision) ON public.boletas TO authenticated;

DO $do$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['datos_pago_trabajador','boletas','exportaciones'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t||'_lectura_por_rol', t);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING ((SELECT public.mi_rol_en_empresa(id_empresa)) IN (''DUENO'',''RRHH'',''CONTADOR''))', t||'_lectura_por_rol', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', 'exigir_mfa_'||t, t);
    EXECUTE format('CREATE POLICY %I ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING ((SELECT public.sesion_cumple_mfa()))', 'exigir_mfa_'||t, t);
  END LOOP;
END $do$;

CREATE OR REPLACE FUNCTION public.guardar_datos_pago(p_id_trabajador uuid, p_banco text, p_cuenta text, p_cuspp text, p_celular text, p_correo text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $fn$
DECLARE v_emp uuid; v_actor uuid;
BEGIN
  SELECT id_empresa INTO v_emp FROM public.trabajadores WHERE id_trabajador = p_id_trabajador;
  v_actor := app_private.exigir_rol(v_emp, ARRAY['DUENO','RRHH'], 'Solo el dueño o RR. HH. guardan los datos de pago');
  BEGIN
    INSERT INTO public.datos_pago_trabajador AS d (id_trabajador, id_empresa, banco, cuenta, cuspp, celular, correo)
    VALUES (p_id_trabajador, v_emp, left(btrim(coalesce(p_banco,'')),40), replace(coalesce(p_cuenta,''),' ',''),
            upper(btrim(coalesce(p_cuspp,''))), replace(coalesce(p_celular,''),' ',''), lower(btrim(coalesce(p_correo,''))))
    ON CONFLICT (id_trabajador) DO UPDATE SET banco = excluded.banco, cuenta = excluded.cuenta, cuspp = excluded.cuspp,
      celular = excluded.celular, correo = excluded.correo;
  EXCEPTION WHEN check_violation OR string_data_right_truncation THEN
    RAISE EXCEPTION 'Revise la cuenta, el CUSPP, el celular o el correo' USING ERRCODE = '22023';
  END;
  INSERT INTO app_private.auditoria_boletas (id_empresa, id_registro, accion, ejecutado_por)
  VALUES (v_emp, p_id_trabajador, 'DATOS_PAGO', v_actor);
  RETURN true;
END;
$fn$;

-- Copia congelada de lo que muestra la boleta.
CREATE OR REPLACE FUNCTION app_private.armar_boleta(p_id_detalle uuid, p_nota text)
RETURNS jsonb LANGUAGE sql STABLE SET search_path TO '' AS $fn$
  SELECT jsonb_build_object(
    'empresa', e.razon_social, 'ruc', e.ruc, 'periodo', p.periodo,
    'trabajador', t.nombres || ' ' || t.apellidos, 'documento', t.tipo_documento || ' ' || t.numero_documento,
    'cargo', coalesce(h.cargo,''), 'regimen', d.regimen_trabajador, 'fecha_ingreso', t.fecha_ingreso,
    'pension', d.sistema_pension || coalesce(' ' || d.codigo_afp, ''), 'dias', d.dias_laborados,
    'lineas', coalesce((SELECT jsonb_agg(jsonb_build_object('codigo', c.codigo_concepto, 'concepto', k.descripcion,
                 'tipo', k.tipo, 'monto', c.monto) ORDER BY k.orden)
               FROM public.detalle_concepto c JOIN public.conceptos_planilla k USING (codigo_concepto)
               WHERE c.id_detalle = d.id_detalle), '[]'),
    'ingresos', d.total_ingresos, 'descuentos', d.total_descuentos, 'neto', d.neto_a_pagar,
    'aportes_empleador', d.aporte_empleador, 'nota', coalesce(p_nota,''))
  FROM public.detalle_planilla d
  JOIN public.planillas p USING (id_planilla)
  JOIN public.empresas e ON e.id_empresa = p.id_empresa
  JOIN public.trabajadores t ON t.id_trabajador = d.id_trabajador
  JOIN public.historial_laboral h ON h.id_historial = d.id_historial
  WHERE d.id_detalle = p_id_detalle
$fn$;

CREATE OR REPLACE FUNCTION app_private.insertar_boleta(p_id_detalle uuid, p_actor uuid, p_rectifica uuid, p_nota text)
RETURNS uuid LANGUAGE plpgsql SET search_path TO '' AS $fn$
DECLARE v_c jsonb; v_id uuid;
BEGIN
  v_c := app_private.armar_boleta(p_id_detalle, p_nota);
  INSERT INTO public.boletas (id_empresa, id_detalle, id_trabajador, periodo, contenido, hash_sha256, rectifica_a, motivo, emitida_por)
  SELECT p.id_empresa, d.id_detalle, d.id_trabajador, p.periodo, v_c,
         encode(sha256(convert_to(v_c::text, 'UTF8')), 'hex'), p_rectifica, coalesce(p_nota,''), p_actor
  FROM public.detalle_planilla d JOIN public.planillas p USING (id_planilla) WHERE d.id_detalle = p_id_detalle
  RETURNING id_boleta INTO v_id;
  INSERT INTO app_private.auditoria_boletas (id_empresa, id_registro, accion, ejecutado_por)
  SELECT id_empresa, v_id, CASE WHEN p_rectifica IS NULL THEN 'EMITIR' ELSE 'RECTIFICAR' END, p_actor
  FROM public.boletas WHERE id_boleta = v_id;
  RETURN v_id;
END;
$fn$;

-- HU050
CREATE OR REPLACE FUNCTION public.emitir_boletas(p_id_planilla uuid)
RETURNS int LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $fn$
DECLARE pl public.planillas; v_actor uuid; r record; n int := 0;
BEGIN
  SELECT * INTO pl FROM public.planillas WHERE id_planilla = p_id_planilla FOR UPDATE;
  v_actor := app_private.exigir_rol(pl.id_empresa, ARRAY['DUENO','CONTADOR'], 'Solo el dueño o el contador emiten boletas');
  IF pl.estado = 'BORRADOR' THEN RAISE EXCEPTION 'La planilla debe estar aprobada' USING ERRCODE = '55000'; END IF;
  FOR r IN SELECT d.id_detalle FROM public.detalle_planilla d WHERE d.id_planilla = p_id_planilla
           AND NOT EXISTS (SELECT 1 FROM public.boletas b WHERE b.id_detalle = d.id_detalle AND b.estado <> 'ANULADA') LOOP
    PERFORM app_private.insertar_boleta(r.id_detalle, v_actor, NULL, NULL);
    n := n + 1;
  END LOOP;
  IF n = 0 THEN RAISE EXCEPTION 'Todas las boletas de esta planilla ya están emitidas' USING ERRCODE = '22023'; END IF;
  RETURN n;
END;
$fn$;

CREATE OR REPLACE FUNCTION app_private.tomar_boleta(p_id uuid, p_roles text[])
RETURNS public.boletas LANGUAGE plpgsql SET search_path TO '' AS $fn$
DECLARE b public.boletas;
BEGIN
  SELECT * INTO b FROM public.boletas WHERE id_boleta = p_id FOR UPDATE;
  PERFORM app_private.exigir_rol(b.id_empresa, p_roles, 'Su rol no permite cambiar boletas');
  IF b.estado = 'ANULADA' THEN RAISE EXCEPTION 'La boleta está anulada' USING ERRCODE = '55000'; END IF;
  RETURN b;
END;
$fn$;

-- HU053
CREATE OR REPLACE FUNCTION public.anular_boleta(p_id uuid, p_motivo text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $fn$
DECLARE b public.boletas;
BEGIN
  b := app_private.tomar_boleta(p_id, ARRAY['DUENO','CONTADOR']);
  IF length(btrim(coalesce(p_motivo,''))) < 5 THEN RAISE EXCEPTION 'Escriba el motivo' USING ERRCODE = '22023'; END IF;
  UPDATE public.boletas SET estado = 'ANULADA', motivo = left(btrim(p_motivo),200), token_hash = NULL, token_vence = NULL
  WHERE id_boleta = p_id;
  INSERT INTO app_private.auditoria_boletas (id_empresa, id_registro, accion, ejecutado_por, detalle)
  VALUES (b.id_empresa, p_id, 'ANULAR', auth.uid(), jsonb_build_object('motivo', p_motivo));
  RETURN true;
END;
$fn$;

-- HU052: los importes de una planilla aprobada no cambian; se reemiten los datos y la nota.
CREATE OR REPLACE FUNCTION public.rectificar_boleta(p_id uuid, p_motivo text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $fn$
DECLARE b public.boletas;
BEGIN
  b := app_private.tomar_boleta(p_id, ARRAY['DUENO','CONTADOR']);
  PERFORM public.anular_boleta(p_id, p_motivo);
  RETURN app_private.insertar_boleta(b.id_detalle, auth.uid(), p_id, left(btrim(p_motivo),200));
END;
$fn$;

-- HU054: devuelve el secreto del enlace una sola vez; en la base solo queda su huella. Vence en 30 días.
CREATE OR REPLACE FUNCTION public.compartir_boleta(p_id uuid, p_canal text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $fn$
DECLARE b public.boletas; v_token text;
BEGIN
  b := app_private.tomar_boleta(p_id, ARRAY['DUENO','CONTADOR','RRHH']);
  IF p_canal NOT IN ('EMAIL','WHATSAPP') THEN RAISE EXCEPTION 'Elija correo o WhatsApp' USING ERRCODE = '22023'; END IF;
  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  UPDATE public.boletas SET estado = 'ENVIADA', canal_envio = p_canal, fecha_envio = clock_timestamp(),
    token_hash = encode(sha256(convert_to(v_token,'UTF8')),'hex'), token_vence = clock_timestamp() + interval '30 days',
    intentos_fallidos = 0
  WHERE id_boleta = p_id;
  INSERT INTO app_private.auditoria_boletas (id_empresa, id_registro, accion, ejecutado_por, detalle)
  VALUES (b.id_empresa, p_id, 'COMPARTIR', auth.uid(), jsonb_build_object('canal', p_canal));
  RETURN v_token;
END;
$fn$;

-- El trabajador abre su boleta sin cuenta: necesita el enlace y su número de documento.
-- Un error devuelve NULL (no excepción) para que el contador de intentos se guarde.
CREATE OR REPLACE FUNCTION public.abrir_boleta(p_token text, p_documento text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $fn$
DECLARE b public.boletas;
BEGIN
  IF coalesce(p_token,'') !~ '^[0-9a-f]{64}$' THEN RETURN NULL; END IF;
  SELECT * INTO b FROM public.boletas WHERE token_hash = encode(sha256(convert_to(p_token,'UTF8')),'hex') FOR UPDATE;
  IF b.id_boleta IS NULL OR b.estado = 'ANULADA' OR b.token_vence < clock_timestamp() OR b.intentos_fallidos >= 5 THEN RETURN NULL; END IF;
  IF split_part(b.contenido->>'documento', ' ', 2) IS DISTINCT FROM upper(btrim(coalesce(p_documento,''))) THEN
    UPDATE public.boletas SET intentos_fallidos = intentos_fallidos + 1 WHERE id_boleta = b.id_boleta;
    RETURN NULL;
  END IF;
  UPDATE public.boletas SET fecha_acuse = coalesce(fecha_acuse, clock_timestamp()), intentos_fallidos = 0 WHERE id_boleta = b.id_boleta;
  RETURN jsonb_build_object('contenido', b.contenido, 'hash', b.hash_sha256);
END;
$fn$;

-- Quita separadores y evita que Excel interprete un texto como fórmula.
CREATE OR REPLACE FUNCTION app_private.celda(p text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path TO '' AS $fn$
  SELECT regexp_replace(translate(coalesce(p,''), E';|"\r\n\t', ''), '^[=+@-]+', '')
$fn$;

-- HU055 y HU056
CREATE OR REPLACE FUNCTION public.generar_exportacion(p_id_planilla uuid, p_tipo text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $fn$
DECLARE pl public.planillas; v_actor uuid; v_ruc text; v_nombre text; v_txt text; v_n int; v_id uuid; v_mes text;
BEGIN
  SELECT * INTO pl FROM public.planillas WHERE id_planilla = p_id_planilla FOR UPDATE;
  v_actor := app_private.exigir_rol(pl.id_empresa, ARRAY['DUENO','CONTADOR'], 'Solo el dueño o el contador generan archivos');
  IF pl.estado = 'BORRADOR' THEN RAISE EXCEPTION 'La planilla debe estar aprobada' USING ERRCODE = '55000'; END IF;
  SELECT ruc INTO v_ruc FROM public.empresas WHERE id_empresa = pl.id_empresa;
  v_mes := to_char(pl.periodo, 'YYYYMM');

  IF p_tipo = 'PLAME_REM' THEN
    -- Estructura 18. ONP (0607), EsSalud (0804) y SIS no se importan.
    v_nombre := '0601' || v_mes || v_ruc || '.rem';
    SELECT string_agg(concat_ws('|', CASE t.tipo_documento WHEN 'DNI' THEN '01' WHEN 'CE' THEN '04' ELSE '07' END,
             t.numero_documento, c.codigo_concepto, c.monto::text, c.monto::text) || '|', E'\r\n' ORDER BY t.numero_documento, c.codigo_concepto), count(*)
      INTO v_txt, v_n
    FROM public.detalle_planilla d JOIN public.trabajadores t USING (id_trabajador) JOIN public.detalle_concepto c USING (id_detalle)
    WHERE d.id_planilla = p_id_planilla AND c.codigo_concepto NOT IN ('0607','0804','SIS');
  ELSIF p_tipo = 'PLAME_JOR' THEN
    -- Estructura 14: horas ordinarias (8 por día computado) y de sobretiempo.
    v_nombre := '0601' || v_mes || v_ruc || '.jor';
    SELECT string_agg(concat_ws('|', CASE x.tipo_documento WHEN 'DNI' THEN '01' WHEN 'CE' THEN '04' ELSE '07' END,
             x.numero_documento, (x.dias_laborados * 8)::text, '0', floor(x.extra)::int::text, round((x.extra - floor(x.extra)) * 60)::int::text) || '|',
             E'\r\n' ORDER BY x.numero_documento), count(*)
      INTO v_txt, v_n
    FROM (SELECT t.tipo_documento, t.numero_documento, d.dias_laborados,
                 coalesce((SELECT sum(c.cantidad) FROM public.detalle_concepto c WHERE c.id_detalle = d.id_detalle
                           AND c.codigo_concepto IN ('0105','0106')), 0) AS extra
          FROM public.detalle_planilla d JOIN public.trabajadores t USING (id_trabajador) WHERE d.id_planilla = p_id_planilla) x;
  ELSIF p_tipo = 'AFPNET' THEN
    -- Columnas A–Q de la guía para empleadores de AFPnet, sin filas de título.
    v_nombre := 'AFPNET_' || v_ruc || '_' || v_mes || '.csv';
    WITH f AS (
      SELECT row_number() OVER (ORDER BY t.apellidos, t.nombres) AS sec, t.*, d.codigo_afp,
             coalesce(g.cuspp,'') AS cuspp, coalesce(a.base, 0) AS base, a.base IS NULL AS sin_aporte
      FROM public.detalle_planilla d JOIN public.trabajadores t USING (id_trabajador)
      LEFT JOIN public.datos_pago_trabajador g ON g.id_trabajador = t.id_trabajador
      LEFT JOIN LATERAL (SELECT c.base_calculo AS base FROM public.detalle_concepto c
                         WHERE c.id_detalle = d.id_detalle AND c.codigo_concepto = '0608') a ON true
      WHERE d.id_planilla = p_id_planilla AND d.sistema_pension = 'AFP')
    SELECT string_agg(concat_ws(';', sec::text, cuspp,
             CASE tipo_documento WHEN 'DNI' THEN '0' WHEN 'CE' THEN '1' ELSE '4' END, numero_documento,
             app_private.celda(split_part(apellidos,' ',1)),
             app_private.celda(btrim(substr(apellidos, length(split_part(apellidos,' ',1)) + 1))),
             app_private.celda(nombres), 'S',
             CASE WHEN date_trunc('month', fecha_ingreso) = pl.periodo THEN 'S' ELSE 'N' END,
             CASE WHEN date_trunc('month', fecha_cese) = pl.periodo THEN 'S' ELSE 'N' END,
             CASE WHEN sin_aporte THEN 'O' ELSE '' END,
             to_char(base, 'FM9999990.00'), '0.00', '0.00', '0.00', 'N',
             CASE codigo_afp WHEN 'HABITAT' THEN 'HA' WHEN 'INTEGRA' THEN 'IN' WHEN 'PRIMA' THEN 'RI' WHEN 'PROFUTURO' THEN 'PR' ELSE '' END),
             E'\r\n' ORDER BY sec), count(*)
      INTO v_txt, v_n FROM f;
  ELSIF p_tipo = 'BANCO' THEN
    v_nombre := 'BANCO_' || v_ruc || '_' || v_mes || '.csv';
    SELECT 'Documento;Trabajador;Banco;Cuenta;Importe' || E'\r\n' || string_agg(concat_ws(';', t.numero_documento,
             app_private.celda(t.apellidos || ' ' || t.nombres), app_private.celda(g.banco), coalesce(g.cuenta,''),
             to_char(d.neto_a_pagar, 'FM9999990.00')), E'\r\n' ORDER BY t.apellidos, t.nombres), count(*)
      INTO v_txt, v_n
    FROM public.detalle_planilla d JOIN public.trabajadores t USING (id_trabajador)
    LEFT JOIN public.datos_pago_trabajador g ON g.id_trabajador = t.id_trabajador
    WHERE d.id_planilla = p_id_planilla AND d.neto_a_pagar > 0;
  ELSE
    RAISE EXCEPTION 'Elija un tipo de archivo' USING ERRCODE = '22023';
  END IF;
  IF v_n = 0 THEN RAISE EXCEPTION 'No hay datos para ese archivo' USING ERRCODE = '22023'; END IF;

  INSERT INTO public.exportaciones (id_empresa, id_planilla, tipo, nombre_archivo, contenido, filas, generado_por)
  VALUES (pl.id_empresa, p_id_planilla, p_tipo, v_nombre, v_txt || E'\r\n', v_n, v_actor)
  RETURNING id_exportacion INTO v_id;
  INSERT INTO app_private.auditoria_boletas (id_empresa, id_registro, accion, ejecutado_por, detalle)
  VALUES (pl.id_empresa, v_id, 'EXPORTAR', v_actor, jsonb_build_object('tipo', p_tipo));
  RETURN v_id;
END;
$fn$;

-- HU058
CREATE OR REPLACE FUNCTION public.eliminar_exportacion(p_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $fn$
DECLARE x public.exportaciones; v_actor uuid;
BEGIN
  SELECT * INTO x FROM public.exportaciones WHERE id_exportacion = p_id FOR UPDATE;
  v_actor := app_private.exigir_rol(x.id_empresa, ARRAY['DUENO','CONTADOR'], 'Solo el dueño o el contador eliminan archivos');
  IF x.estado = 'ANULADA' THEN RAISE EXCEPTION 'El archivo ya fue eliminado' USING ERRCODE = '55000'; END IF;
  UPDATE public.exportaciones SET estado = 'ANULADA' WHERE id_exportacion = p_id;
  INSERT INTO app_private.auditoria_boletas (id_empresa, id_registro, accion, ejecutado_por)
  VALUES (x.id_empresa, p_id, 'ELIMINAR_ARCHIVO', v_actor);
  RETURN true;
END;
$fn$;

REVOKE ALL ON FUNCTION app_private.armar_boleta(uuid,text), app_private.insertar_boleta(uuid,uuid,uuid,text),
  app_private.tomar_boleta(uuid,text[]), app_private.celda(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.guardar_datos_pago(uuid,text,text,text,text,text), public.emitir_boletas(uuid),
  public.anular_boleta(uuid,text), public.rectificar_boleta(uuid,text), public.compartir_boleta(uuid,text),
  public.abrir_boleta(text,text), public.generar_exportacion(uuid,text), public.eliminar_exportacion(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.guardar_datos_pago(uuid,text,text,text,text,text), public.emitir_boletas(uuid),
  public.anular_boleta(uuid,text), public.rectificar_boleta(uuid,text), public.compartir_boleta(uuid,text),
  public.abrir_boleta(text,text), public.generar_exportacion(uuid,text), public.eliminar_exportacion(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.abrir_boleta(text,text) TO anon;
COMMIT;
