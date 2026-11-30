-- Vista controlada: solo el destinatario autenticado y con correo
-- confirmado puede leer la empresa/rol asociados a su enlace secreto.
CREATE OR REPLACE FUNCTION public.consultar_invitacion_empresa(p_token_hash text)
RETURNS TABLE(empresa text,rol text,vence_en timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO ''
AS $fn$
DECLARE
  v_actor uuid := (SELECT auth.uid());
  v_email text;
BEGIN
  IF v_actor IS NULL OR p_token_hash IS NULL OR p_token_hash !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Invitación no disponible' USING ERRCODE='42501';
  END IF;
  SELECT lower(btrim(a.email)) INTO v_email FROM auth.users a
  WHERE a.id=v_actor AND a.email_confirmed_at IS NOT NULL;
  IF v_email IS NULL THEN
    RAISE EXCEPTION 'Verifica el correo de tu cuenta primero' USING ERRCODE='42501';
  END IF;
  RETURN QUERY SELECT e.razon_social::text,r.nombre::text,i.vence_en
  FROM app_private.invitaciones_empresa i
  JOIN public.empresas e ON e.id_empresa=i.id_empresa
  JOIN public.roles r ON r.id_rol=i.id_rol
  WHERE i.token_hash=p_token_hash
    AND i.correo=v_email
    AND i.estado='PENDIENTE'
    AND i.vence_en>now()
    AND e.estado_verificacion<>'RECHAZADA'
    AND r.estado='ACTIVO';
END;
$fn$;
REVOKE ALL ON FUNCTION public.consultar_invitacion_empresa(text)
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.consultar_invitacion_empresa(text)
 TO authenticated;
