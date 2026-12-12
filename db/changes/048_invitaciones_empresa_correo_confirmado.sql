-- PlanillaFácil Perú | invitaciones por empresa, sin otorgar acceso por solo conocer un enlace.
-- Requiere correo verificado de la MISMA cuenta invitada y aceptación explícita.
-- NO envía mensajes por sí misma ni habilita operaciones legales/pagos.
-- Las tablas privadas no se exponen por PostgREST.
INSERT INTO public.roles(nombre,descripcion,estado)
SELECT 'REVISOR','Revisión interna empresarial; sin autorización de pagos ni planillas','ACTIVO'
WHERE NOT EXISTS(SELECT 1 FROM public.roles WHERE nombre='REVISOR');

CREATE TABLE app_private.invitaciones_empresa (
  id_invitacion uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  id_empresa uuid NOT NULL REFERENCES public.empresas(id_empresa) ON DELETE CASCADE,
  correo text NOT NULL CHECK (correo=lower(btrim(correo)) AND char_length(correo) BETWEEN 5 AND 254),
  id_rol uuid NOT NULL REFERENCES public.roles(id_rol),
  token_hash text NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  estado text NOT NULL DEFAULT 'PENDIENTE'
    CHECK (estado IN ('PENDIENTE','ACEPTADA','REVOCADA','EXPIRADA')),
  creado_por uuid NOT NULL REFERENCES auth.users(id),
  aceptado_por uuid REFERENCES auth.users(id),
  revocado_por uuid REFERENCES auth.users(id),
  creado_en timestamptz NOT NULL DEFAULT now(),
  vence_en timestamptz NOT NULL DEFAULT (now() + interval '7 days'),
  aceptado_en timestamptz,
  revocado_en timestamptz,
  actualizado_en timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT invitacion_fechas_validas CHECK (vence_en>creado_en),
  CONSTRAINT invitacion_aceptada_consistente CHECK (
    (estado='ACEPTADA' AND aceptado_por IS NOT NULL AND aceptado_en IS NOT NULL)
    OR (estado<>'ACEPTADA' AND aceptado_en IS NULL AND aceptado_por IS NULL)
  )
);
CREATE UNIQUE INDEX invitacion_empresa_correo_pendiente_unica
  ON app_private.invitaciones_empresa(id_empresa,correo)
  WHERE estado='PENDIENTE';
CREATE INDEX invitaciones_empresa_id_estado_idx
  ON app_private.invitaciones_empresa(id_empresa,estado,creado_en DESC);
ALTER TABLE app_private.invitaciones_empresa ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app_private.invitaciones_empresa FROM PUBLIC,anon,authenticated;

-- Función de invitación: solo DUENO actual de la empresa.
CREATE OR REPLACE FUNCTION public.crear_invitacion_empresa(
  p_id_empresa uuid,p_correo text,p_rol text,p_token_hash text
)
RETURNS TABLE(id_invitacion uuid,vence_en timestamptz)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $fn$
DECLARE
  v_actor uuid := (SELECT auth.uid());
  v_correo text := lower(btrim(p_correo));
  v_rol uuid;
  v_id uuid;
  v_vence timestamptz;
  v_existentes integer;
BEGIN
  IF v_actor IS NULL THEN RAISE EXCEPTION 'Debe iniciar sesión' USING ERRCODE='28000'; END IF;
  IF p_id_empresa IS NULL OR p_correo IS NULL OR p_rol IS NULL OR p_token_hash IS NULL
    OR char_length(v_correo)>254
    OR v_correo !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    OR p_token_hash !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Datos de invitación inválidos' USING ERRCODE='22023';
  END IF;
  -- El bloqueo de la empresa serializa invitaciones simultáneas y cuotas.
  PERFORM 1 FROM public.empresas e
  WHERE e.id_empresa=p_id_empresa AND e.estado_verificacion<>'RECHAZADA'
    AND EXISTS(
      SELECT 1 FROM public.empresa_usuarios eu JOIN public.roles r ON r.id_rol=eu.id_rol
      WHERE eu.id_empresa=e.id_empresa AND eu.id_usuario=v_actor
        AND r.nombre='DUENO' AND r.estado='ACTIVO'
    ) FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Solo el dueño de la empresa puede invitar'
      USING ERRCODE='42501';
  END IF;
  SELECT r.id_rol INTO v_rol FROM public.roles r
  WHERE r.nombre=p_rol AND r.estado='ACTIVO'
    AND r.nombre IN ('REVISOR','CONTADOR','RRHH');
  IF v_rol IS NULL THEN
    RAISE EXCEPTION 'Rol no permitido para invitaciones'
      USING ERRCODE='22023';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.empresa_usuarios eu
    JOIN auth.users au ON au.id=eu.id_usuario
    WHERE eu.id_empresa=p_id_empresa AND lower(au.email)=v_correo
  ) THEN
    RAISE EXCEPTION 'El correo ya pertenece a esta empresa'
      USING ERRCODE='23505';
  END IF;
  -- Caducar tokens antiguos antes de aplicar unicidad (no cambia la membresía).
  UPDATE app_private.invitaciones_empresa i
  SET estado='EXPIRADA',actualizado_en=now()
  WHERE i.id_empresa=p_id_empresa AND i.estado='PENDIENTE'
    AND i.vence_en<=now();

  IF EXISTS(SELECT 1 FROM app_private.invitaciones_empresa i
      WHERE i.id_empresa=p_id_empresa AND i.correo=v_correo AND i.estado='PENDIENTE') THEN
    RAISE EXCEPTION 'Ya existe una invitación pendiente para ese correo'
      USING ERRCODE='23505';
  END IF;
  SELECT count(*)::int INTO v_existentes FROM app_private.invitaciones_empresa i
  WHERE i.id_empresa=p_id_empresa AND i.creado_en>now()-interval '24 hours';
  IF v_existentes>=10 THEN
    RAISE EXCEPTION 'Límite de 10 invitaciones por empresa cada 24 horas'
      USING ERRCODE='54000';
  END IF;
  INSERT INTO app_private.invitaciones_empresa(
    id_empresa,correo,id_rol,token_hash,creado_por
  ) VALUES(p_id_empresa,v_correo,v_rol,p_token_hash,v_actor)
  RETURNING app_private.invitaciones_empresa.id_invitacion,
            app_private.invitaciones_empresa.vence_en
  INTO v_id,v_vence;

  RETURN QUERY SELECT v_id,v_vence;
END;
$fn$;

-- Una invitación no otorga acceso hasta que la MISMA dirección de correo
-- haya sido confirmada por Supabase Auth.
CREATE OR REPLACE FUNCTION public.aceptar_invitacion_empresa(p_token_hash text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $fn$
DECLARE
  v_actor uuid := (SELECT auth.uid());
  v_correo_auth text;
  v_i app_private.invitaciones_empresa%ROWTYPE;
  v_rol_nombre text;
BEGIN
  IF v_actor IS NULL THEN RAISE EXCEPTION 'Inicia sesión para aceptar la invitación' USING ERRCODE='28000'; END IF;
  IF p_token_hash IS NULL OR p_token_hash !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Enlace de invitación inválido' USING ERRCODE='22023';
  END IF;

  SELECT lower(btrim(a.email)) INTO v_correo_auth
  FROM auth.users a WHERE a.id=v_actor AND a.email_confirmed_at IS NOT NULL;
  IF v_correo_auth IS NULL THEN
    RAISE EXCEPTION 'Debes verificar tu correo electrónico primero'
      USING ERRCODE='42501';
  END IF;

  SELECT i.* INTO v_i FROM app_private.invitaciones_empresa i
  WHERE i.token_hash=p_token_hash FOR UPDATE;
  IF NOT FOUND OR v_i.estado<>'PENDIENTE' OR v_i.vence_en<=now() THEN
    RAISE EXCEPTION 'La invitación no existe, venció o ya fue utilizada'
      USING ERRCODE='42501';
  END IF;
  IF v_correo_auth<>v_i.correo THEN
    RAISE EXCEPTION 'Esta invitación pertenece a otro correo electrónico'
      USING ERRCODE='42501';
  END IF;
  IF NOT EXISTS(
    SELECT 1 FROM public.empresas e WHERE e.id_empresa=v_i.id_empresa
    AND e.estado_verificacion<>'RECHAZADA'
  ) THEN RAISE EXCEPTION 'La empresa ya no acepta invitaciones' USING ERRCODE='42501'; END IF;

  SELECT r.nombre INTO v_rol_nombre FROM public.roles r
  WHERE r.id_rol=v_i.id_rol AND r.estado='ACTIVO'
    AND r.nombre IN ('REVISOR','CONTADOR','RRHH');
  IF v_rol_nombre IS NULL THEN
    RAISE EXCEPTION 'El rol ya no está disponible' USING ERRCODE='42501';
  END IF;
  IF EXISTS(
    SELECT 1 FROM public.empresa_usuarios eu
    WHERE eu.id_empresa=v_i.id_empresa AND eu.id_usuario=v_actor
  ) THEN
    RAISE EXCEPTION 'Tu cuenta ya pertenece a esta empresa'
      USING ERRCODE='23505';
  END IF;

  -- Vinculación idempotente con auth.users: jamás a otra identidad.
  INSERT INTO public.usuarios(id_usuario,email)
  VALUES (v_actor,v_correo_auth)
  ON CONFLICT(id_usuario) DO NOTHING;

  INSERT INTO public.empresa_usuarios(id_empresa,id_usuario,id_rol)
  VALUES (v_i.id_empresa,v_actor,v_i.id_rol);

  UPDATE app_private.invitaciones_empresa
  SET estado='ACEPTADA',aceptado_por=v_actor,aceptado_en=now(),actualizado_en=now()
  WHERE id_invitacion=v_i.id_invitacion;
  RETURN true;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.revocar_invitacion_empresa(p_id_invitacion uuid)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $fn$
DECLARE
  v_actor uuid := (SELECT auth.uid());
  v_id_empresa uuid;
BEGIN
  IF v_actor IS NULL OR p_id_invitacion IS NULL THEN
    RAISE EXCEPTION 'Solicitud inválida' USING ERRCODE='22023';
  END IF;
  SELECT id_empresa INTO v_id_empresa FROM app_private.invitaciones_empresa
  WHERE id_invitacion=p_id_invitacion AND estado='PENDIENTE' FOR UPDATE;
  IF v_id_empresa IS NULL THEN RAISE EXCEPTION 'La invitación ya no está pendiente' USING ERRCODE='42501'; END IF;
  IF NOT EXISTS(
    SELECT 1 FROM public.empresa_usuarios eu JOIN public.roles r ON r.id_rol=eu.id_rol
    WHERE eu.id_empresa=v_id_empresa AND eu.id_usuario=v_actor
      AND r.nombre='DUENO' AND r.estado='ACTIVO'
  ) THEN RAISE EXCEPTION 'No autorizado para revocar' USING ERRCODE='42501'; END IF;
  UPDATE app_private.invitaciones_empresa
  SET estado='REVOCADA',revocado_por=v_actor,revocado_en=now(),actualizado_en=now()
  WHERE id_invitacion=p_id_invitacion;
  RETURN true;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.listar_invitaciones_empresa(p_id_empresa uuid)
RETURNS TABLE(
  id_invitacion uuid,correo text,rol text,estado text,
  creado_en timestamptz,vence_en timestamptz,aceptado_en timestamptz
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO ''
AS $fn$
DECLARE v_actor uuid := (SELECT auth.uid());
BEGIN
  IF v_actor IS NULL OR p_id_empresa IS NULL
    OR NOT EXISTS(
      SELECT 1 FROM public.empresa_usuarios eu JOIN public.roles r ON r.id_rol=eu.id_rol
      WHERE eu.id_empresa=p_id_empresa AND eu.id_usuario=v_actor
        AND r.nombre='DUENO' AND r.estado='ACTIVO'
    ) THEN
      RAISE EXCEPTION 'No autorizado para consultar invitaciones' USING ERRCODE='42501';
  END IF;
  RETURN QUERY SELECT i.id_invitacion,i.correo,r.nombre::text,
    CASE WHEN i.estado='PENDIENTE' AND i.vence_en<=now() THEN 'EXPIRADA' ELSE i.estado END,
    i.creado_en,i.vence_en,i.aceptado_en
  FROM app_private.invitaciones_empresa i
  JOIN public.roles r ON r.id_rol=i.id_rol
  WHERE i.id_empresa=p_id_empresa ORDER BY i.creado_en DESC LIMIT 50;
END;
$fn$;

REVOKE ALL ON FUNCTION public.crear_invitacion_empresa(uuid,text,text,text) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.aceptar_invitacion_empresa(text) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.revocar_invitacion_empresa(uuid) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.listar_invitaciones_empresa(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.crear_invitacion_empresa(uuid,text,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.aceptar_invitacion_empresa(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.revocar_invitacion_empresa(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.listar_invitaciones_empresa(uuid) TO authenticated;

COMMENT ON TABLE app_private.invitaciones_empresa IS
'Invitaciones con token secreto almacenado únicamente como SHA-256. Solo funciones de servidor; no envía correos automáticamente.';
