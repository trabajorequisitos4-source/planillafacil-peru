-- RPC para el futuro panel de administracion de tasas.
CREATE OR REPLACE FUNCTION public.es_aprobador_laboral()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $$
  SELECT (SELECT auth.uid()) IS NOT NULL
   AND EXISTS (
     SELECT 1 FROM app_private.aprobadores_laborales a
     WHERE a.id_usuario=(SELECT auth.uid())
   );
$$;
REVOKE ALL ON FUNCTION public.es_aprobador_laboral()
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.es_aprobador_laboral()
 TO authenticated;

CREATE OR REPLACE FUNCTION public.listar_tasas_laborales_pendientes()
RETURNS TABLE (
 id_version uuid,codigo text,alcance text,valor numeric,
 vigencia_desde date,vigencia_hasta date,
 fuente_url text,fuente_documento text
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=''
AS $$
BEGIN
 IF (SELECT auth.uid()) IS NULL OR NOT EXISTS (
   SELECT 1 FROM app_private.aprobadores_laborales a
   WHERE a.id_usuario=(SELECT auth.uid())
 ) THEN
   RAISE EXCEPTION 'No autorizado para consultar tasas pendientes';
 END IF;

 RETURN QUERY SELECT
  v.id_version,v.codigo,v.alcance,v.valor,
  v.vigencia_desde,v.vigencia_hasta,
  v.fuente_url,v.fuente_documento
 FROM public.parametros_laborales_versiones v
 WHERE v.estado='PENDIENTE'
 ORDER BY v.codigo,v.alcance,v.vigencia_desde;
END;
$$;
REVOKE ALL ON FUNCTION public.listar_tasas_laborales_pendientes()
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.listar_tasas_laborales_pendientes()
 TO authenticated;
