-- PlanillaFácil Perú: bandeja de invitaciones empresariales sin correo.
-- Se basa exclusivamente en la identidad Auth confirmada. Nunca devuelve
-- token_hash; no concede acceso por la existencia de una notificación.
CREATE OR REPLACE FUNCTION public.listar_mis_invitaciones_empresa()
RETURNS TABLE (
  id_invitacion uuid,
  empresa text,
  rol text,
  vence_en timestamptz,
  creado_en timestamptz
)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO ''
AS $fn$
DECLARE
  v_actor uuid := (SELECT auth.uid());
  v_correo text;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Debes iniciar sesión'
      USING ERRCODE='28000';
  END IF;
  SELECT lower(btrim(a.email)) INTO v_correo
  FROM auth.users a
  WHERE a.id=v_actor AND a.email_confirmed_at IS NOT NULL;
  IF v_correo IS NULL THEN
    -- Evitar revelar invitaciones a cuentas que todavía no verificaron el correo.
    RETURN;
  END IF;
  RETURN QUERY
  SELECT
    i.id_invitacion,
    e.razon_social::text,
    r.nombre::text,
    i.vence_en,
    i.creado_en
  FROM app_private.invitaciones_empresa i
  JOIN public.empresas e ON e.id_empresa=i.id_empresa
  JOIN public.roles r ON r.id_rol=i.id_rol
  WHERE i.correo=v_correo
    AND i.estado='PENDIENTE'
    AND i.vence_en>now()
    AND e.estado_verificacion<>'RECHAZADA'
    AND r.estado='ACTIVO'
    AND r.nombre IN ('REVISOR','CONTADOR','RRHH')
    AND NOT EXISTS (
      SELECT 1 FROM public.empresa_usuarios m
      WHERE m.id_empresa=i.id_empresa AND m.id_usuario=v_actor
    )
  ORDER BY i.creado_en DESC
  LIMIT 30;
END;
$fn$;

-- Aceptar desde la bandeja: identifica la invitación por id, pero únicamente
-- si el correo confirmado del actor coincide. Reutiliza las comprobaciones
-- y el bloqueo de fila de aceptar_invitacion_empresa.
CREATE OR REPLACE FUNCTION public.aceptar_mi_invitacion_empresa(p_id_invitacion uuid)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $fn$
DECLARE
  v_actor uuid := (SELECT auth.uid());
  v_correo text;
  v_token_hash text;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Debes iniciar sesión'
      USING ERRCODE='28000';
  END IF;
  IF p_id_invitacion IS NULL THEN
    RAISE EXCEPTION 'Invitación inválida'
      USING ERRCODE='22023';
  END IF;
  SELECT lower(btrim(a.email)) INTO v_correo
  FROM auth.users a
  WHERE a.id=v_actor AND a.email_confirmed_at IS NOT NULL;
  IF v_correo IS NULL THEN
    RAISE EXCEPTION 'Primero debes confirmar tu correo'
      USING ERRCODE='42501';
  END IF;
  SELECT i.token_hash INTO v_token_hash
  FROM app_private.invitaciones_empresa i
  WHERE i.id_invitacion=p_id_invitacion
    AND i.correo=v_correo
    AND i.estado='PENDIENTE'
    AND i.vence_en>now()
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invitación no disponible para esta cuenta'
      USING ERRCODE='42501';
  END IF;
  RETURN public.aceptar_invitacion_empresa(v_token_hash);
END;
$fn$;

REVOKE ALL ON FUNCTION public.listar_mis_invitaciones_empresa()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.aceptar_mi_invitacion_empresa(uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.listar_mis_invitaciones_empresa()
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.aceptar_mi_invitacion_empresa(uuid)
  TO authenticated;

COMMENT ON FUNCTION public.listar_mis_invitaciones_empresa() IS
  'Invitaciones internas pendientes para la identidad con correo confirmado; no requiere SMTP ni expone tokens.';
COMMENT ON FUNCTION public.aceptar_mi_invitacion_empresa(uuid) IS
  'Acepta una invitación interna con el correo verificado de la sesión; un solo uso, sin acceso por conocer su UUID.';
