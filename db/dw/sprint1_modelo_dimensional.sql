-- PlanillaFácil Perú · Sprint 1 · Modelo dimensional del módulo de seguridad (esquema dw)
-- Constelación de 2 tablas de hechos que comparten dim_tiempo, dim_empresa y dim_rol.
-- Fuente: app_private.invitaciones_empresa, app_private.auditoria_membresias_empresa,
--         public.empresa_usuarios y auth.sessions. Reejecutable; no modifica las tablas de origen.
BEGIN;
CREATE SCHEMA IF NOT EXISTS dw;
REVOKE ALL ON SCHEMA dw FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS dw.dim_tiempo (
  sk_tiempo        INTEGER PRIMARY KEY,               -- AAAAMMDD
  fecha            DATE NOT NULL UNIQUE,
  anio             SMALLINT NOT NULL,
  trimestre        SMALLINT NOT NULL CHECK (trimestre BETWEEN 1 AND 4),
  mes              SMALLINT NOT NULL CHECK (mes BETWEEN 1 AND 12),
  nombre_mes       VARCHAR(10) NOT NULL,
  dia              SMALLINT NOT NULL CHECK (dia BETWEEN 1 AND 31),
  nombre_dia       VARCHAR(10) NOT NULL,
  es_fin_de_semana BOOLEAN NOT NULL
);
CREATE TABLE IF NOT EXISTS dw.dim_empresa (
  sk_empresa          SERIAL PRIMARY KEY,
  id_empresa          UUID NOT NULL UNIQUE,              -- clave natural
  ruc                 CHAR(11) NOT NULL,
  razon_social        VARCHAR(200) NOT NULL,
  regimen_empresa     VARCHAR(20) NOT NULL,
  estado_verificacion VARCHAR(20) NOT NULL,
  fecha_carga         TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS dw.dim_rol (
  sk_rol      SMALLSERIAL PRIMARY KEY,
  nombre      VARCHAR(30) NOT NULL UNIQUE,
  otorgable   BOOLEAN NOT NULL                          -- se puede dar por invitación
);
CREATE TABLE IF NOT EXISTS dw.dim_evento (
  sk_evento   SMALLINT PRIMARY KEY,
  codigo      VARCHAR(20) NOT NULL UNIQUE,
  descripcion VARCHAR(80) NOT NULL,
  hu          VARCHAR(10) NOT NULL
);
CREATE TABLE IF NOT EXISTS dw.dim_nivel_sesion (
  sk_nivel    SMALLINT PRIMARY KEY,
  codigo      VARCHAR(5) NOT NULL UNIQUE,                -- aal1 | aal2
  descripcion VARCHAR(80) NOT NULL
);
-- Hechos 1: un registro por cada evento de membresía (invitar, aceptar, rechazar, revocar, cambiar rol, retirar)
CREATE TABLE IF NOT EXISTS dw.hechos_membresia (
  id_hecho         BIGSERIAL PRIMARY KEY,
  id_origen        UUID NOT NULL,                        -- dimensión degenerada (invitación o evento de auditoría)
  sk_tiempo        INTEGER NOT NULL REFERENCES dw.dim_tiempo,
  sk_empresa       INTEGER NOT NULL REFERENCES dw.dim_empresa,
  sk_rol           SMALLINT NOT NULL REFERENCES dw.dim_rol,
  sk_evento        SMALLINT NOT NULL REFERENCES dw.dim_evento,
  hora_evento      SMALLINT NOT NULL CHECK (hora_evento BETWEEN 0 AND 23),
  cantidad_eventos SMALLINT NOT NULL DEFAULT 1,          -- medida aditiva
  horas_respuesta  NUMERIC(8,2),                         -- medida no aditiva: horas entre invitación y respuesta
  UNIQUE (id_origen, sk_evento)
);
-- Hechos 2: un registro por cada sesión de Supabase Auth
CREATE TABLE IF NOT EXISTS dw.hechos_sesion (
  id_sesion          UUID PRIMARY KEY,                   -- dimensión degenerada
  sk_tiempo          INTEGER NOT NULL REFERENCES dw.dim_tiempo,
  sk_empresa         INTEGER REFERENCES dw.dim_empresa,  -- empresa principal del usuario (puede no tener)
  sk_rol             SMALLINT REFERENCES dw.dim_rol,
  sk_nivel           SMALLINT NOT NULL REFERENCES dw.dim_nivel_sesion,
  hora_inicio        SMALLINT NOT NULL CHECK (hora_inicio BETWEEN 0 AND 23),
  cantidad_sesiones  SMALLINT NOT NULL DEFAULT 1,        -- medida aditiva
  con_doble_factor   SMALLINT NOT NULL CHECK (con_doble_factor IN (0,1))  -- medida aditiva
);
CREATE INDEX IF NOT EXISTS ix_hm_tiempo ON dw.hechos_membresia (sk_tiempo);
CREATE INDEX IF NOT EXISTS ix_hm_empresa ON dw.hechos_membresia (sk_empresa);
CREATE INDEX IF NOT EXISTS ix_hs_tiempo ON dw.hechos_sesion (sk_tiempo);

INSERT INTO dw.dim_evento VALUES
  (1,'INVITAR','El dueño crea una invitación','HU001'),
  (2,'ACEPTAR','El invitado acepta y se une a la empresa','HU005'),
  (3,'RECHAZAR','El invitado rechaza la invitación','HU007'),
  (4,'REVOCAR','El dueño anula una invitación pendiente','HU008'),
  (5,'EXPIRAR','La invitación venció sin respuesta','HU001'),
  (6,'CAMBIAR_ROL','El dueño cambia el rol de un colaborador','HU003'),
  (7,'RETIRAR','El dueño retira a un colaborador','HU004')
ON CONFLICT DO NOTHING;
INSERT INTO dw.dim_nivel_sesion VALUES
  (1,'aal1','Solo contraseña'),(2,'aal2','Contraseña y código de la app (doble factor)')
ON CONFLICT DO NOTHING;

-- Proceso ETL: extrae de app_private, public y auth; transforma (fechas en hora de Lima, claves sustitutas); carga.
CREATE OR REPLACE FUNCTION dw.cargar() RETURNS TABLE (tabla text, filas bigint)
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $fn$
BEGIN
  -- Tiempo: todos los días con algún evento
  INSERT INTO dw.dim_tiempo
  SELECT to_char(f,'YYYYMMDD')::int, f, extract(year FROM f), extract(quarter FROM f), extract(month FROM f),
         (ARRAY['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'])[extract(month FROM f)],
         extract(day FROM f), (ARRAY['domingo','lunes','martes','miércoles','jueves','viernes','sábado'])[extract(dow FROM f)+1],
         extract(dow FROM f) IN (0,6)
  FROM (SELECT DISTINCT (x AT TIME ZONE 'America/Lima')::date f FROM (
          SELECT creado_en x FROM app_private.invitaciones_empresa UNION ALL SELECT aceptado_en FROM app_private.invitaciones_empresa
          UNION ALL SELECT rechazado_en FROM app_private.invitaciones_empresa UNION ALL SELECT revocado_en FROM app_private.invitaciones_empresa
          UNION ALL SELECT vence_en FROM app_private.invitaciones_empresa UNION ALL SELECT fecha FROM app_private.auditoria_membresias_empresa
          UNION ALL SELECT created_at FROM auth.sessions) t WHERE x IS NOT NULL) d
  ON CONFLICT DO NOTHING;
  -- Empresas (tipo 1: se sobrescriben los cambios)
  INSERT INTO dw.dim_empresa (id_empresa, ruc, razon_social, regimen_empresa, estado_verificacion)
  SELECT id_empresa, ruc, razon_social, regimen_empresa, estado_verificacion FROM public.empresas
  ON CONFLICT (id_empresa) DO UPDATE SET razon_social=EXCLUDED.razon_social, regimen_empresa=EXCLUDED.regimen_empresa,
    estado_verificacion=EXCLUDED.estado_verificacion, fecha_carga=now();
  INSERT INTO dw.dim_rol (nombre, otorgable)
  SELECT nombre, nombre IN ('REVISOR','CONTADOR','RRHH') FROM public.roles ON CONFLICT DO NOTHING;

  -- Hechos de membresía: eventos de las invitaciones
  INSERT INTO dw.hechos_membresia (id_origen, sk_tiempo, sk_empresa, sk_rol, sk_evento, hora_evento, horas_respuesta)
  SELECT i.id_invitacion, to_char(e.cuando AT TIME ZONE 'America/Lima','YYYYMMDD')::int, de.sk_empresa, dr.sk_rol, e.sk_evento,
         extract(hour FROM e.cuando AT TIME ZONE 'America/Lima'),
         CASE WHEN e.sk_evento IN (2,3) THEN round(extract(epoch FROM e.cuando - i.creado_en)/3600.0, 2) END
  FROM app_private.invitaciones_empresa i
  JOIN public.roles r ON r.id_rol = i.id_rol
  JOIN dw.dim_rol dr ON dr.nombre = r.nombre
  JOIN dw.dim_empresa de ON de.id_empresa = i.id_empresa
  CROSS JOIN LATERAL (VALUES (1::smallint, i.creado_en), (2::smallint, i.aceptado_en), (3::smallint, i.rechazado_en),
                             (4::smallint, i.revocado_en), (5::smallint, CASE WHEN i.estado='EXPIRADA' THEN i.vence_en END)) e(sk_evento, cuando)
  WHERE e.cuando IS NOT NULL
  ON CONFLICT (id_origen, sk_evento) DO NOTHING;
  -- Hechos de membresía: cambios de rol y retiros (auditoría)
  INSERT INTO dw.hechos_membresia (id_origen, sk_tiempo, sk_empresa, sk_rol, sk_evento, hora_evento)
  SELECT a.id_evento, to_char(a.fecha AT TIME ZONE 'America/Lima','YYYYMMDD')::int, de.sk_empresa, dr.sk_rol,
         CASE a.accion WHEN 'CAMBIAR_ROL' THEN 6 ELSE 7 END, extract(hour FROM a.fecha AT TIME ZONE 'America/Lima')
  FROM app_private.auditoria_membresias_empresa a
  JOIN dw.dim_empresa de ON de.id_empresa = a.id_empresa
  JOIN dw.dim_rol dr ON dr.nombre = coalesce(a.rol_nuevo, a.rol_anterior)
  ON CONFLICT (id_origen, sk_evento) DO NOTHING;

  -- Hechos de sesión
  INSERT INTO dw.hechos_sesion (id_sesion, sk_tiempo, sk_empresa, sk_rol, sk_nivel, hora_inicio, con_doble_factor)
  SELECT s.id, to_char(s.created_at AT TIME ZONE 'America/Lima','YYYYMMDD')::int, m.sk_empresa, m.sk_rol,
         CASE WHEN s.aal::text = 'aal2' THEN 2 ELSE 1 END, extract(hour FROM s.created_at AT TIME ZONE 'America/Lima'),
         CASE WHEN EXISTS (SELECT 1 FROM auth.mfa_factors f WHERE f.user_id = s.user_id AND f.status = 'verified') THEN 1 ELSE 0 END
  FROM auth.sessions s
  LEFT JOIN LATERAL (SELECT de.sk_empresa, dr.sk_rol FROM public.empresa_usuarios eu
                     JOIN public.roles r ON r.id_rol = eu.id_rol JOIN dw.dim_rol dr ON dr.nombre = r.nombre
                     JOIN dw.dim_empresa de ON de.id_empresa = eu.id_empresa
                     WHERE eu.id_usuario = s.user_id ORDER BY eu.fecha_asignacion LIMIT 1) m ON true
  ON CONFLICT (id_sesion) DO UPDATE SET sk_nivel = EXCLUDED.sk_nivel, con_doble_factor = EXCLUDED.con_doble_factor;

  -- s.aal se actualiza cuando la sesión pasa a AAL2 (se toma el último valor)
  RETURN QUERY SELECT 'dim_tiempo', count(*) FROM dw.dim_tiempo
     UNION ALL SELECT 'dim_empresa', count(*) FROM dw.dim_empresa
     UNION ALL SELECT 'dim_rol', count(*) FROM dw.dim_rol
     UNION ALL SELECT 'hechos_membresia', count(*) FROM dw.hechos_membresia
     UNION ALL SELECT 'hechos_sesion', count(*) FROM dw.hechos_sesion;
END;
$fn$;
REVOKE ALL ON FUNCTION dw.cargar() FROM PUBLIC, anon, authenticated;
COMMIT;
