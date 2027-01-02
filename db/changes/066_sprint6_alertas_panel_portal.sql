-- Sprint 6 · Alertas, panel y portal del trabajador (HU059–HU068). Reejecutable.
-- Los avisos se ven dentro del sistema; el envío por correo o WhatsApp lo confirma la persona.
BEGIN;

CREATE TABLE IF NOT EXISTS public.alertas (
  id_alerta uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  id_empresa uuid NOT NULL REFERENCES public.empresas(id_empresa),
  tipo_evento varchar(13) NOT NULL CHECK (tipo_evento IN ('PAGO_AFP','PLAME','CTS','GRATIFICACION','OTRO')),
  descripcion varchar(120) NOT NULL DEFAULT '',
  fecha_limite date NOT NULL,
  canal varchar(10) NOT NULL DEFAULT 'EMAIL' CHECK (canal IN ('EMAIL','WHATSAPP')),
  dias_aviso smallint NOT NULL DEFAULT 5 CHECK (dias_aviso BETWEEN 0 AND 30),
  estado varchar(10) NOT NULL DEFAULT 'PENDIENTE' CHECK (estado IN ('PENDIENTE','CUMPLIDA','ANULADA')),
  creado_por uuid NOT NULL REFERENCES auth.users(id),
  fecha_creacion timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE UNIQUE INDEX IF NOT EXISTS alerta_unica ON public.alertas (id_empresa, tipo_evento, fecha_limite, descripcion) WHERE estado <> 'ANULADA';

CREATE TABLE IF NOT EXISTS app_private.auditoria_alertas (
  id_evento uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  id_empresa uuid NOT NULL, id_alerta uuid NOT NULL, accion text NOT NULL,
  ejecutado_por uuid NOT NULL REFERENCES auth.users(id), fecha timestamptz NOT NULL DEFAULT clock_timestamp()
);

ALTER TABLE public.datos_pago_trabajador ADD COLUMN IF NOT EXISTS direccion varchar(150) NOT NULL DEFAULT '';
ALTER TABLE public.alertas ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_private.auditoria_alertas ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.alertas, app_private.auditoria_alertas FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.alertas TO authenticated;
DROP POLICY IF EXISTS alertas_lectura_por_rol ON public.alertas;
CREATE POLICY alertas_lectura_por_rol ON public.alertas FOR SELECT TO authenticated
  USING ((SELECT public.mi_rol_en_empresa(id_empresa)) IN ('DUENO','RRHH','CONTADOR'));
DROP POLICY IF EXISTS exigir_mfa_alertas ON public.alertas;
CREATE POLICY exigir_mfa_alertas ON public.alertas AS RESTRICTIVE FOR ALL TO authenticated USING ((SELECT public.sesion_cumple_mfa()));

-- HU059 (p_id nulo) y HU061.
CREATE OR REPLACE FUNCTION public.guardar_alerta(p_id uuid, p_id_empresa uuid, p_tipo text, p_descripcion text,
  p_fecha date, p_canal text, p_dias int)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $fn$
DECLARE a public.alertas; v_emp uuid := p_id_empresa; v_actor uuid; v_id uuid;
BEGIN
  IF p_id IS NOT NULL THEN
    SELECT * INTO a FROM public.alertas WHERE id_alerta = p_id FOR UPDATE;
    v_emp := a.id_empresa;
  END IF;
  v_actor := app_private.exigir_rol(v_emp, ARRAY['DUENO','CONTADOR'], 'Solo el dueño o el contador configuran alertas');
  IF p_canal IS NULL OR p_canal NOT IN ('EMAIL','WHATSAPP') OR p_dias IS NULL OR p_dias NOT BETWEEN 0 AND 30 THEN
    RAISE EXCEPTION 'Elija el canal y entre 0 y 30 días de aviso' USING ERRCODE = '22023';
  END IF;
  IF p_id IS NOT NULL THEN
    IF a.estado <> 'PENDIENTE' THEN RAISE EXCEPTION 'Solo se cambia una alerta pendiente' USING ERRCODE = '55000'; END IF;
    UPDATE public.alertas SET canal = p_canal, dias_aviso = p_dias WHERE id_alerta = p_id;
    v_id := p_id;
  ELSE
    IF p_tipo IS NULL OR p_tipo NOT IN ('PAGO_AFP','PLAME','CTS','GRATIFICACION','OTRO') OR p_fecha IS NULL
       OR p_fecha < current_date - 31 OR (p_tipo = 'OTRO' AND btrim(coalesce(p_descripcion,'')) = '') THEN
      RAISE EXCEPTION 'Complete la obligación y una fecha de vencimiento válida' USING ERRCODE = '22023';
    END IF;
    BEGIN
      INSERT INTO public.alertas (id_empresa, tipo_evento, descripcion, fecha_limite, canal, dias_aviso, creado_por)
      VALUES (v_emp, p_tipo, left(btrim(coalesce(p_descripcion,'')),120), p_fecha, p_canal, p_dias, v_actor)
      RETURNING id_alerta INTO v_id;
    EXCEPTION WHEN unique_violation THEN RAISE EXCEPTION 'Esa alerta ya existe' USING ERRCODE = '23505';
    END;
  END IF;
  INSERT INTO app_private.auditoria_alertas (id_empresa, id_alerta, accion, ejecutado_por)
  VALUES (v_emp, v_id, CASE WHEN p_id IS NULL THEN 'CREAR' ELSE 'MODIFICAR' END, v_actor);
  RETURN v_id;
END;
$fn$;

-- HU062 (ANULADA) y cierre de la obligación (CUMPLIDA).
CREATE OR REPLACE FUNCTION public.cerrar_alerta(p_id uuid, p_estado text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $fn$
DECLARE a public.alertas; v_actor uuid;
BEGIN
  SELECT * INTO a FROM public.alertas WHERE id_alerta = p_id FOR UPDATE;
  v_actor := app_private.exigir_rol(a.id_empresa, ARRAY['DUENO','CONTADOR'], 'Solo el dueño o el contador configuran alertas');
  IF p_estado IS NULL OR p_estado NOT IN ('CUMPLIDA','ANULADA') OR a.estado = 'ANULADA' THEN
    RAISE EXCEPTION 'La alerta ya fue eliminada' USING ERRCODE = '55000';
  END IF;
  UPDATE public.alertas SET estado = p_estado WHERE id_alerta = p_id;
  INSERT INTO app_private.auditoria_alertas (id_empresa, id_alerta, accion, ejecutado_por)
  VALUES (a.id_empresa, p_id, p_estado, v_actor);
  RETURN true;
END;
$fn$;

-- El trabajador es quien inició sesión con el correo confirmado que la empresa registró en sus datos.
CREATE OR REPLACE FUNCTION app_private.mis_fichas()
RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $fn$
  SELECT g.id_trabajador FROM public.datos_pago_trabajador g JOIN auth.users u ON lower(btrim(u.email)) = g.correo
  WHERE u.id = (SELECT auth.uid()) AND u.email_confirmed_at IS NOT NULL AND g.correo <> '' AND public.sesion_cumple_mfa()
$fn$;

-- HU066 y HU067.
CREATE OR REPLACE FUNCTION public.mi_portal()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $fn$
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id_trabajador', t.id_trabajador, 'empresa', e.razon_social, 'trabajador', t.nombres || ' ' || t.apellidos,
    'celular', g.celular, 'direccion', g.direccion,
    'vacaciones', (SELECT jsonb_build_object('ganados', s.ganados, 'gozados', s.gozados, 'saldo', s.saldo)
                   FROM app_private.saldo_vacaciones(t.id_trabajador, current_date) s),
    'cts', coalesce((SELECT jsonb_agg(jsonb_build_object('desde', b.periodo_desde, 'hasta', b.periodo_hasta, 'monto', b.monto,
                      'estado', b.estado, 'banco', b.banco) ORDER BY b.periodo_desde DESC)
                   FROM public.beneficios b WHERE b.id_trabajador = t.id_trabajador AND b.tipo = 'CTS' AND b.estado <> 'ANULADO'), '[]'),
    'boletas', coalesce((SELECT jsonb_agg(jsonb_build_object('id', b.id_boleta, 'periodo', b.periodo, 'neto', b.contenido->'neto') ORDER BY b.periodo DESC)
                   FROM public.boletas b WHERE b.id_trabajador = t.id_trabajador AND b.estado <> 'ANULADA'), '[]')
  )), '[]')
  FROM public.datos_pago_trabajador g
  JOIN public.trabajadores t USING (id_trabajador)
  JOIN public.empresas e ON e.id_empresa = t.id_empresa
  WHERE g.id_trabajador IN (SELECT app_private.mis_fichas())
$fn$;

-- Abrir una boleta propia desde el portal registra el acuse.
CREATE OR REPLACE FUNCTION public.mi_boleta(p_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $fn$
DECLARE v jsonb;
BEGIN
  UPDATE public.boletas SET fecha_acuse = coalesce(fecha_acuse, clock_timestamp())
  WHERE id_boleta = p_id AND estado <> 'ANULADA' AND id_trabajador IN (SELECT app_private.mis_fichas())
  RETURNING jsonb_build_object('contenido', contenido, 'hash', hash_sha256) INTO v;
  RETURN v;
END;
$fn$;

-- HU068: solo celular y dirección. El correo lo cambia la empresa porque es la llave de acceso.
CREATE OR REPLACE FUNCTION public.actualizar_mi_contacto(p_id_trabajador uuid, p_celular text, p_direccion text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $fn$
DECLARE v_cel text := replace(coalesce(p_celular,''),' ','');
BEGIN
  IF p_id_trabajador IS NULL OR NOT EXISTS (SELECT 1 FROM app_private.mis_fichas() f WHERE f = p_id_trabajador) THEN
    RAISE EXCEPTION 'No puede cambiar estos datos' USING ERRCODE = '42501';
  END IF;
  IF v_cel !~ '^(9[0-9]{8})?$' THEN RAISE EXCEPTION 'El celular tiene 9 dígitos y empieza en 9' USING ERRCODE = '22023'; END IF;
  UPDATE public.datos_pago_trabajador SET celular = v_cel, direccion = left(btrim(coalesce(p_direccion,'')),150)
  WHERE id_trabajador = p_id_trabajador;
  RETURN true;
END;
$fn$;

REVOKE ALL ON FUNCTION app_private.mis_fichas() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.guardar_alerta(uuid,uuid,text,text,date,text,int), public.cerrar_alerta(uuid,text),
  public.mi_portal(), public.mi_boleta(uuid), public.actualizar_mi_contacto(uuid,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.guardar_alerta(uuid,uuid,text,text,date,text,int), public.cerrar_alerta(uuid,text),
  public.mi_portal(), public.mi_boleta(uuid), public.actualizar_mi_contacto(uuid,text,text) TO authenticated;
COMMIT;
