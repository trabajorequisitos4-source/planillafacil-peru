-- PlanillaFácil Perú · Sprint 2 · Modelo dimensional de empresas, trabajadores y parámetros legales (esquema dw)
-- Amplía el modelo del Sprint 1 (db/dw/sprint1_modelo_dimensional.sql, que debe ejecutarse antes):
-- reutiliza dim_tiempo, dim_empresa y dim_evento y agrega 4 dimensiones y 3 tablas de hechos.
-- Fuente: public.trabajadores, public.historial_laboral, public.empresas, public.demo_parametros_legales_referencia
--         y las auditorías app_private.auditoria_empresas, auditoria_trabajadores y auditoria_parametros_legales.
-- Reejecutable; no modifica las tablas de origen. Por la Ley 29733 no se copian el número de documento ni los nombres.
BEGIN;

CREATE TABLE IF NOT EXISTS dw.dim_trabajador (
  sk_trabajador  SERIAL PRIMARY KEY,
  id_trabajador  UUID NOT NULL UNIQUE,                 -- clave natural
  tipo_documento VARCHAR(3) NOT NULL,                  -- DNI, CE o PAS (sin el número)
  tiene_hijos    BOOLEAN NOT NULL,
  fecha_ingreso  DATE NOT NULL,
  fecha_cese     DATE,
  motivo_cese    VARCHAR(20),
  estado         VARCHAR(10) NOT NULL,                 -- ACTIVO o BAJA (tipo 1: se sobrescribe)
  fecha_carga    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS dw.dim_regimen_laboral (
  sk_regimen              SMALLINT PRIMARY KEY,
  codigo                  VARCHAR(20) NOT NULL UNIQUE,
  descripcion             VARCHAR(80) NOT NULL,
  gratificaciones_por_anio NUMERIC(3,1) NOT NULL,      -- en sueldos por año
  cts_por_anio            NUMERIC(3,1) NOT NULL,       -- en sueldos por año
  dias_vacaciones         SMALLINT NOT NULL
);
CREATE TABLE IF NOT EXISTS dw.dim_pension (
  sk_pension    SMALLINT PRIMARY KEY,
  sistema       VARCHAR(3) NOT NULL,                   -- ONP o AFP
  codigo_afp    VARCHAR(10),
  tipo_comision VARCHAR(5),
  UNIQUE NULLS NOT DISTINCT (sistema, codigo_afp, tipo_comision)
);
CREATE TABLE IF NOT EXISTS dw.dim_parametro (
  sk_parametro SMALLSERIAL PRIMARY KEY,
  codigo       VARCHAR(40) NOT NULL UNIQUE,
  unidad       VARCHAR(10) NOT NULL                    -- PEN, FRACCION o RECARGO
);

-- Hechos 3: un registro por cada versión de las condiciones de un trabajador (historial_laboral)
CREATE TABLE IF NOT EXISTS dw.hechos_condicion_laboral (
  id_historial       UUID PRIMARY KEY,                  -- dimensión degenerada
  sk_tiempo          INTEGER NOT NULL REFERENCES dw.dim_tiempo,   -- fecha desde la que rige
  sk_empresa         INTEGER NOT NULL REFERENCES dw.dim_empresa,
  sk_trabajador      INTEGER NOT NULL REFERENCES dw.dim_trabajador,
  sk_regimen         SMALLINT NOT NULL REFERENCES dw.dim_regimen_laboral,
  sk_pension         SMALLINT NOT NULL REFERENCES dw.dim_pension,
  sueldo_basico      NUMERIC(10,2) NOT NULL,            -- semiaditiva: se suma entre trabajadores, no en el tiempo
  variacion_sueldo   NUMERIC(10,2),                     -- frente a la versión anterior (NULL en la primera)
  dias_vigencia      INTEGER NOT NULL CHECK (dias_vigencia >= 0),
  es_vigente         SMALLINT NOT NULL CHECK (es_vigente IN (0,1))
);
-- Hechos 4: un registro por cada evento auditado de empresas, trabajadores y parámetros
CREATE TABLE IF NOT EXISTS dw.hechos_movimiento (
  id_origen        UUID PRIMARY KEY,                    -- dimensión degenerada (evento de auditoría)
  sk_tiempo        INTEGER NOT NULL REFERENCES dw.dim_tiempo,
  sk_empresa       INTEGER REFERENCES dw.dim_empresa,   -- NULL en los eventos de parámetros
  sk_trabajador    INTEGER REFERENCES dw.dim_trabajador,
  sk_parametro     SMALLINT REFERENCES dw.dim_parametro,
  sk_evento        SMALLINT NOT NULL REFERENCES dw.dim_evento,
  hora_evento      SMALLINT NOT NULL CHECK (hora_evento BETWEEN 0 AND 23),
  cantidad_eventos SMALLINT NOT NULL DEFAULT 1           -- medida aditiva
);
-- Hechos 5: un registro por cada vigencia de un parámetro legal
CREATE TABLE IF NOT EXISTS dw.hechos_parametro_legal (
  id_hecho       BIGSERIAL PRIMARY KEY,
  sk_tiempo      INTEGER NOT NULL REFERENCES dw.dim_tiempo,   -- inicio de la vigencia
  sk_parametro   SMALLINT NOT NULL REFERENCES dw.dim_parametro,
  valor          NUMERIC(14,4) NOT NULL,                -- no aditiva
  variacion_pct  NUMERIC(7,2),                          -- frente a la vigencia anterior del mismo código
  dias_vigencia  INTEGER NOT NULL CHECK (dias_vigencia > 0),
  UNIQUE (sk_parametro, sk_tiempo)
);
CREATE INDEX IF NOT EXISTS ix_hcl_empresa ON dw.hechos_condicion_laboral (sk_empresa);
CREATE INDEX IF NOT EXISTS ix_hmo_tiempo ON dw.hechos_movimiento (sk_tiempo);

INSERT INTO dw.dim_regimen_laboral VALUES
  (1, 'GENERAL_728',    'Régimen general (D. Leg. 728)',              2.0, 1.0, 30),
  (2, 'PEQUENA_REMYPE', 'Pequeña empresa inscrita en el REMYPE',      1.0, 0.5, 15),
  (3, 'MICRO_REMYPE',   'Microempresa inscrita en el REMYPE',         0.0, 0.0, 15)
ON CONFLICT DO NOTHING;
INSERT INTO dw.dim_pension VALUES
  (1,'ONP',NULL,NULL),
  (2,'AFP','HABITAT','FLUJO'),(3,'AFP','HABITAT','MIXTA'),(4,'AFP','INTEGRA','FLUJO'),(5,'AFP','INTEGRA','MIXTA'),
  (6,'AFP','PRIMA','FLUJO'),(7,'AFP','PRIMA','MIXTA'),(8,'AFP','PROFUTURO','FLUJO'),(9,'AFP','PROFUTURO','MIXTA')
ON CONFLICT DO NOTHING;
INSERT INTO dw.dim_evento VALUES
  (8,  'REGISTRAR_EMPRESA',    'El usuario registra su empresa con el RUC',     'HU013'),
  (9,  'MODIFICAR_EMPRESA',    'El dueño modifica los datos de la empresa',     'HU015'),
  (10, 'ELIMINAR_EMPRESA',     'El dueño elimina una empresa sin trabajadores', 'HU016'),
  (11, 'REGISTRAR_TRABAJADOR', 'Se registra un trabajador',                     'HU017'),
  (12, 'CAMBIAR_CONDICIONES',  'Cambio de sueldo, cargo o pensión',             'HU019'),
  (13, 'DAR_BAJA',             'Baja de un trabajador cesado',                  'HU020'),
  (14, 'REGISTRAR_PARAMETRO',  'Se registra un parámetro legal',                'HU021'),
  (15, 'MODIFICAR_PARAMETRO',  'Se corrige un parámetro legal',                 'HU023'),
  (16, 'ELIMINAR_PARAMETRO',   'Se elimina un parámetro futuro',                'HU024')
ON CONFLICT DO NOTHING;

-- Proceso ETL del Sprint 2
CREATE OR REPLACE FUNCTION dw.cargar_sprint2() RETURNS TABLE (tabla text, filas bigint)
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $fn$
BEGIN
  -- Tiempo: fechas de vigencia y de los eventos (hora de Lima)
  INSERT INTO dw.dim_tiempo
  SELECT to_char(f,'YYYYMMDD')::int, f, extract(year FROM f), extract(quarter FROM f), extract(month FROM f),
         (ARRAY['enero','febrero','marzo','abril','mayo','junio','julio','agosto','setiembre','octubre','noviembre','diciembre'])[extract(month FROM f)],
         extract(day FROM f), (ARRAY['domingo','lunes','martes','miércoles','jueves','viernes','sábado'])[extract(dow FROM f) + 1],
         extract(dow FROM f) IN (0, 6)
  FROM (SELECT vigente_desde AS f FROM public.historial_laboral
        UNION SELECT vigente_desde FROM public.demo_parametros_legales_referencia
        UNION SELECT (fecha AT TIME ZONE 'America/Lima')::date FROM app_private.auditoria_empresas
        UNION SELECT (fecha AT TIME ZONE 'America/Lima')::date FROM app_private.auditoria_trabajadores
        UNION SELECT (fecha AT TIME ZONE 'America/Lima')::date FROM app_private.auditoria_parametros_legales) x
  ON CONFLICT DO NOTHING;

  -- Empresas: las vigentes y, desde la auditoría, las eliminadas (tipo 1)
  INSERT INTO dw.dim_empresa (id_empresa, ruc, razon_social, regimen_empresa, estado_verificacion)
  SELECT e.id_empresa, e.ruc, e.razon_social, e.regimen_empresa, e.estado_verificacion FROM public.empresas e
  ON CONFLICT (id_empresa) DO UPDATE SET razon_social = EXCLUDED.razon_social, regimen_empresa = EXCLUDED.regimen_empresa,
    estado_verificacion = EXCLUDED.estado_verificacion, fecha_carga = now();
  INSERT INTO dw.dim_empresa (id_empresa, ruc, razon_social, regimen_empresa, estado_verificacion)
  SELECT DISTINCT ON (a.id_empresa) a.id_empresa, a.ruc, a.antes->>'razon_social', a.antes->>'regimen_empresa', 'ELIMINADA'
  FROM app_private.auditoria_empresas a WHERE a.accion = 'ELIMINAR'
  ON CONFLICT (id_empresa) DO UPDATE SET estado_verificacion = 'ELIMINADA', fecha_carga = now();

  INSERT INTO dw.dim_trabajador (id_trabajador, tipo_documento, tiene_hijos, fecha_ingreso, fecha_cese, motivo_cese, estado)
  SELECT t.id_trabajador, t.tipo_documento, t.tiene_hijos, t.fecha_ingreso, t.fecha_cese, t.motivo_cese, t.estado FROM public.trabajadores t
  ON CONFLICT (id_trabajador) DO UPDATE SET tiene_hijos = EXCLUDED.tiene_hijos, fecha_cese = EXCLUDED.fecha_cese,
    motivo_cese = EXCLUDED.motivo_cese, estado = EXCLUDED.estado, fecha_carga = now();

  INSERT INTO dw.dim_parametro (codigo, unidad)
  SELECT DISTINCT ON (codigo) codigo, unidad FROM public.demo_parametros_legales_referencia ORDER BY codigo, vigente_desde DESC
  ON CONFLICT (codigo) DO UPDATE SET unidad = EXCLUDED.unidad;
  INSERT INTO dw.dim_parametro (codigo, unidad)
  SELECT DISTINCT codigo, coalesce(despues->>'unidad', antes->>'unidad', 'PEN') FROM app_private.auditoria_parametros_legales
  ON CONFLICT (codigo) DO NOTHING;

  -- Hechos 3: condiciones laborales (se recalculan: la versión vigente cambia al cerrarse)
  INSERT INTO dw.hechos_condicion_laboral
  SELECT h.id_historial, to_char(h.vigente_desde,'YYYYMMDD')::int, de.sk_empresa, dt.sk_trabajador, dr.sk_regimen, dp.sk_pension,
         h.sueldo_basico,
         h.sueldo_basico - lag(h.sueldo_basico) OVER (PARTITION BY h.id_trabajador ORDER BY h.vigente_desde),
         greatest(coalesce(h.vigente_hasta, (now() AT TIME ZONE 'America/Lima')::date + 1) - h.vigente_desde, 0),
         (h.vigente_hasta IS NULL)::int
  FROM public.historial_laboral h
  JOIN public.trabajadores t ON t.id_trabajador = h.id_trabajador
  JOIN dw.dim_empresa de ON de.id_empresa = t.id_empresa
  JOIN dw.dim_trabajador dt ON dt.id_trabajador = h.id_trabajador
  JOIN dw.dim_regimen_laboral dr ON dr.codigo = h.regimen_trabajador
  JOIN dw.dim_pension dp ON dp.sistema = h.sistema_pension AND dp.codigo_afp IS NOT DISTINCT FROM h.codigo_afp
                         AND dp.tipo_comision IS NOT DISTINCT FROM h.tipo_comision
  ON CONFLICT (id_historial) DO UPDATE SET dias_vigencia = EXCLUDED.dias_vigencia, es_vigente = EXCLUDED.es_vigente,
    variacion_sueldo = EXCLUDED.variacion_sueldo;

  -- Hechos 4: movimientos auditados
  INSERT INTO dw.hechos_movimiento (id_origen, sk_tiempo, sk_empresa, sk_trabajador, sk_parametro, sk_evento, hora_evento)
  SELECT a.id_evento, to_char(a.fecha AT TIME ZONE 'America/Lima','YYYYMMDD')::int, de.sk_empresa, NULL::int, NULL::smallint,
         CASE a.accion WHEN 'REGISTRAR' THEN 8 WHEN 'MODIFICAR' THEN 9 ELSE 10 END, extract(hour FROM a.fecha AT TIME ZONE 'America/Lima')
  FROM app_private.auditoria_empresas a JOIN dw.dim_empresa de ON de.id_empresa = a.id_empresa
  UNION ALL
  SELECT a.id_evento, to_char(a.fecha AT TIME ZONE 'America/Lima','YYYYMMDD')::int, de.sk_empresa, dt.sk_trabajador, NULL,
         CASE a.accion WHEN 'REGISTRAR' THEN 11 WHEN 'MODIFICAR_CONDICIONES' THEN 12 ELSE 13 END, extract(hour FROM a.fecha AT TIME ZONE 'America/Lima')
  FROM app_private.auditoria_trabajadores a JOIN dw.dim_empresa de ON de.id_empresa = a.id_empresa
  JOIN dw.dim_trabajador dt ON dt.id_trabajador = a.id_trabajador
  UNION ALL
  SELECT a.id_evento, to_char(a.fecha AT TIME ZONE 'America/Lima','YYYYMMDD')::int, NULL::int, NULL::int, dp.sk_parametro,
         CASE a.accion WHEN 'REGISTRAR' THEN 14 WHEN 'MODIFICAR' THEN 15 ELSE 16 END, extract(hour FROM a.fecha AT TIME ZONE 'America/Lima')
  FROM app_private.auditoria_parametros_legales a JOIN dw.dim_parametro dp ON dp.codigo = a.codigo
  ON CONFLICT (id_origen) DO NOTHING;

  -- Hechos 5: vigencias de los parámetros legales (se quitan las que se eliminaron en el origen)
  DELETE FROM dw.hechos_parametro_legal h USING dw.dim_parametro dp
  WHERE dp.sk_parametro = h.sk_parametro AND NOT EXISTS (
    SELECT 1 FROM public.demo_parametros_legales_referencia p
    WHERE p.codigo = dp.codigo AND to_char(p.vigente_desde,'YYYYMMDD')::int = h.sk_tiempo);
  INSERT INTO dw.hechos_parametro_legal (sk_tiempo, sk_parametro, valor, variacion_pct, dias_vigencia)
  SELECT to_char(p.vigente_desde,'YYYYMMDD')::int, dp.sk_parametro, p.valor,
         round(100 * (p.valor / nullif(lag(p.valor) OVER w, 0) - 1), 2), p.vigente_hasta - p.vigente_desde
  FROM public.demo_parametros_legales_referencia p JOIN dw.dim_parametro dp ON dp.codigo = p.codigo
  WINDOW w AS (PARTITION BY p.codigo ORDER BY p.vigente_desde)
  ON CONFLICT (sk_parametro, sk_tiempo) DO UPDATE SET valor = EXCLUDED.valor, variacion_pct = EXCLUDED.variacion_pct,
    dias_vigencia = EXCLUDED.dias_vigencia;

  RETURN QUERY SELECT 'dim_trabajador', count(*) FROM dw.dim_trabajador
     UNION ALL SELECT 'dim_parametro', count(*) FROM dw.dim_parametro
     UNION ALL SELECT 'hechos_condicion_laboral', count(*) FROM dw.hechos_condicion_laboral
     UNION ALL SELECT 'hechos_movimiento', count(*) FROM dw.hechos_movimiento
     UNION ALL SELECT 'hechos_parametro_legal', count(*) FROM dw.hechos_parametro_legal;
END;
$fn$;
REVOKE ALL ON FUNCTION dw.cargar_sprint2() FROM PUBLIC, anon, authenticated;
COMMIT;
