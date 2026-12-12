-- PlanillaFácil Perú: permitir que el destinatario RECHACE una invitación
-- empresarial desde la bandeja, sin SMTP y con auditoría verificable.
-- No altera membresías existentes ni documentos laborales.
ALTER TABLE app_private.invitaciones_empresa
  DROP CONSTRAINT invitaciones_empresa_estado_check;
ALTER TABLE app_private.invitaciones_empresa
  ADD CONSTRAINT invitaciones_empresa_estado_check
  CHECK (estado IN ('PENDIENTE','ACEPTADA','REVOCADA','EXPIRADA','RECHAZADA'));

ALTER TABLE app_private.invitaciones_empresa
  ADD COLUMN rechazado_por uuid REFERENCES auth.users(id),
  ADD COLUMN rechazado_en timestamptz;

ALTER TABLE app_private.invitaciones_empresa
  ADD CONSTRAINT invitacion_rechazada_consistente
  CHECK (
    (estado='RECHAZADA' AND rechazado_por IS NOT NULL AND rechazado_en IS NOT NULL)
    OR
    (estado<>'RECHAZADA' AND rechazado_por IS NULL AND rechazado_en IS NULL)
  );

CREATE OR REPLACE FUNCTION public.rechazar_mi_invitacion_empresa(p_id_invitacion uuid)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $fn$
DECLARE
  v_actor uuid := (SELECT auth.uid());
  v_correo text;
  v_id uuid;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Debes iniciar sesión' USING ERRCODE='28000';
  END IF;
  IF p_id_invitacion IS NULL THEN
    RAISE EXCEPTION 'Invitación inválida' USING ERRCODE='22023';
  END IF;
  SELECT lower(btrim(u.email)) INTO v_correo FROM auth.users u
  WHERE u.id=v_actor AND u.email_confirmed_at IS NOT NULL;
  IF v_correo IS NULL THEN
    RAISE EXCEPTION 'Primero debes confirmar tu correo' USING ERRCODE='42501';
  END IF;
  SELECT i.id_invitacion INTO v_id FROM app_private.invitaciones_empresa i
  WHERE i.id_invitacion=p_id_invitacion
    AND i.correo=v_correo
    AND i.estado='PENDIENTE'
    AND i.vence_en>now()
  FOR UPDATE;
  IF v_id IS NULL THEN
    RAISE EXCEPTION 'Invitación no disponible para esta cuenta' USING ERRCODE='42501';
  END IF;

  UPDATE app_private.invitaciones_empresa i
  SET estado='RECHAZADA', rechazado_por=v_actor,
      rechazado_en=now(), actualizado_en=now()
  WHERE i.id_invitacion=v_id;
  RETURN true;
END;
$fn$;

REVOKE ALL ON FUNCTION public.rechazar_mi_invitacion_empresa(uuid)
  FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.rechazar_mi_invitacion_empresa(uuid)
  TO authenticated;
COMMENT ON FUNCTION public.rechazar_mi_invitacion_empresa(uuid) IS
  'El invitado con correo confirmado puede rechazar una invitación pendiente; registra autor y fecha.';
