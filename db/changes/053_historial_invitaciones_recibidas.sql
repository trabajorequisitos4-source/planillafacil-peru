-- Historial privado de invitaciones dirigidas al correo verificado.
-- No devuelve secretos, tokens ni invitaciones de otras cuentas.
CREATE INDEX invitaciones_empresa_correo_fecha_idx
  ON app_private.invitaciones_empresa(correo,creado_en DESC);

CREATE OR REPLACE FUNCTION public.historial_mis_invitaciones_empresa()
RETURNS TABLE (
  id_invitacion uuid,
  empresa text,
  rol text,
  estado text,
  creado_en timestamptz,
  finalizado_en timestamptz
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO ''
AS $fn$
DECLARE
  v_actor uuid := (SELECT auth.uid());
  v_email text;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Debes iniciar sesión' USING ERRCODE='28000';
  END IF;
  SELECT lower(btrim(u.email)) INTO v_email FROM auth.users u
  WHERE u.id=v_actor AND u.email_confirmed_at IS NOT NULL;
  IF v_email IS NULL THEN RETURN; END IF;
  RETURN QUERY
  SELECT i.id_invitacion,e.razon_social::text,r.nombre::text,
    (CASE WHEN i.estado='PENDIENTE' AND i.vence_en<=now()
      THEN 'EXPIRADA' ELSE i.estado END)::text,
    i.creado_en,
    CASE WHEN i.estado='ACEPTADA' THEN i.aceptado_en
         WHEN i.estado='RECHAZADA' THEN i.rechazado_en
         WHEN i.estado='REVOCADA' THEN i.revocado_en
         ELSE i.vence_en END
  FROM app_private.invitaciones_empresa i
  JOIN public.empresas e ON e.id_empresa=i.id_empresa
  JOIN public.roles r ON r.id_rol=i.id_rol
  WHERE i.correo=v_email
    AND (i.estado<>'PENDIENTE' OR i.vence_en<=now())
  ORDER BY i.creado_en DESC
  LIMIT 15;
END;
$fn$;
REVOKE ALL ON FUNCTION public.historial_mis_invitaciones_empresa()
  FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.historial_mis_invitaciones_empresa()
  TO authenticated;
COMMENT ON FUNCTION public.historial_mis_invitaciones_empresa() IS
  'Historial de invitaciones recibidas finalizadas; solo correo confirmado del destinatario y sin tokens.';
