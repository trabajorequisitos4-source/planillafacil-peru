-- Hardening de evidencias: periodos cerrados y auditoría de enlaces privados.
-- No modifica documentos ni planillas ya guardados.

DROP POLICY IF EXISTS demo_sustento_subir ON storage.objects;
CREATE POLICY demo_sustento_subir ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (
 bucket_id='sustentos-incidencias-demo'
 AND array_length(storage.foldername(name),1)=2
 AND EXISTS(
  SELECT 1
  FROM public.demo_incidencias_asistencia i
  JOIN public.entornos_demo d ON d.id_demo=i.id_demo
  JOIN public.demo_incidencias_revisiones r ON r.id_incidencia=i.id_incidencia
  WHERE d.id_usuario=(SELECT auth.uid())
   AND d.fecha_inicio<=now() AND d.fecha_vencimiento>now()
   AND r.estado='PENDIENTE'
   AND (storage.foldername(name))[1]=d.id_demo::text
   AND (storage.foldername(name))[2]=i.id_incidencia::text
   AND NOT EXISTS(
    SELECT 1 FROM public.demo_periodos_asistencia p
    WHERE p.id_demo=i.id_demo
      AND p.periodo=date_trunc('month',i.fecha::timestamp)::date
      AND p.estado='CERRADO'
   )
 )
);

DROP POLICY IF EXISTS demo_sustento_limpiar_huerfano ON storage.objects;
CREATE POLICY demo_sustento_limpiar_huerfano ON storage.objects
FOR DELETE TO authenticated
USING (
 bucket_id='sustentos-incidencias-demo'
 AND NOT EXISTS(
  SELECT 1 FROM public.demo_sustentos_incidencias s
  WHERE s.ruta_storage=name
 )
 AND EXISTS(
  SELECT 1 FROM public.demo_incidencias_asistencia i
  JOIN public.entornos_demo d ON d.id_demo=i.id_demo
  JOIN public.demo_incidencias_revisiones r ON r.id_incidencia=i.id_incidencia
  WHERE d.id_usuario=(SELECT auth.uid())
   AND d.fecha_inicio<=now() AND d.fecha_vencimiento>now()
   AND r.estado='PENDIENTE'
   AND (storage.foldername(name))[1]=d.id_demo::text
   AND (storage.foldername(name))[2]=i.id_incidencia::text
   AND NOT EXISTS(
    SELECT 1 FROM public.demo_periodos_asistencia p
    WHERE p.id_demo=i.id_demo
      AND p.periodo=date_trunc('month',i.fecha::timestamp)::date
      AND p.estado='CERRADO'
   )
 )
);

CREATE OR REPLACE FUNCTION public.registrar_sustento_incidencia_demo(
 p_id_incidencia uuid,
 p_ruta_storage text,
 p_nombre_archivo text,
 p_tipo_mime text,
 p_tamano_bytes bigint,
 p_descripcion text DEFAULT ''
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 v_usuario uuid:=(SELECT auth.uid());
 v_demo uuid;
 v_estado text;
 v_fecha date;
 v_objeto record;
 v_id uuid;
BEGIN
 IF v_usuario IS NULL OR p_id_incidencia IS NULL
 OR p_ruta_storage IS NULL OR p_nombre_archivo IS NULL
 OR length(p_nombre_archivo) NOT BETWEEN 1 AND 180
 OR p_tipo_mime NOT IN ('application/pdf','image/jpeg','image/png')
 OR p_tipo_mime IS NULL
 OR p_tamano_bytes NOT BETWEEN 1 AND 5242880 OR p_tamano_bytes IS NULL
 OR p_descripcion IS NULL OR length(p_descripcion)>500 THEN
  RAISE EXCEPTION 'Metadatos de sustento inválidos';
 END IF;

 SELECT i.id_demo,i.fecha INTO v_demo,v_fecha
 FROM public.demo_incidencias_asistencia i
 JOIN public.entornos_demo d ON d.id_demo=i.id_demo
 WHERE i.id_incidencia=p_id_incidencia
  AND d.id_usuario=v_usuario
  AND d.fecha_inicio<=now() AND d.fecha_vencimiento>now()
 FOR UPDATE OF d;
 IF v_demo IS NULL THEN
  RAISE EXCEPTION 'Incidencia ajena o demostración vencida';
 END IF;

 SELECT r.estado INTO v_estado
 FROM public.demo_incidencias_revisiones r
 WHERE r.id_incidencia=p_id_incidencia FOR UPDATE;
 IF v_estado IS DISTINCT FROM 'PENDIENTE' THEN
  RAISE EXCEPTION 'No se adjunta a incidencias revisadas';
 END IF;

 IF EXISTS(
  SELECT 1 FROM public.demo_periodos_asistencia p
  WHERE p.id_demo=v_demo
   AND p.periodo=date_trunc('month',v_fecha::timestamp)::date
   AND p.estado='CERRADO'
 ) THEN
  RAISE EXCEPTION 'Periodo de asistencia cerrado';
 END IF;

 IF p_ruta_storage NOT LIKE v_demo::text||'/'||p_id_incidencia::text||'/%'
 OR p_ruta_storage LIKE '%..%' OR length(p_ruta_storage)>230 THEN
  RAISE EXCEPTION 'Ruta de archivo inválida';
 END IF;

 SELECT o.name,o.metadata INTO v_objeto FROM storage.objects o
 WHERE o.bucket_id='sustentos-incidencias-demo' AND o.name=p_ruta_storage;
 IF v_objeto.name IS NULL THEN
  RAISE EXCEPTION 'El archivo privado todavía no existe';
 END IF;
 IF coalesce((v_objeto.metadata->>'size')::bigint,-1)<>p_tamano_bytes
 OR coalesce(v_objeto.metadata->>'mimetype','')<>p_tipo_mime THEN
  RAISE EXCEPTION 'Archivo y metadatos no coinciden';
 END IF;

 INSERT INTO public.demo_sustentos_incidencias(
 id_incidencia,id_demo,ruta_storage,nombre_archivo,tipo_mime,
 tamano_bytes,descripcion,subido_por
 ) VALUES(
 p_id_incidencia,v_demo,p_ruta_storage,p_nombre_archivo,p_tipo_mime,
 p_tamano_bytes,btrim(p_descripcion),v_usuario
 )
 RETURNING id_sustento INTO v_id;

 RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.registrar_sustento_incidencia_demo(uuid,text,text,text,bigint,text)
FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.registrar_sustento_incidencia_demo(uuid,text,text,text,bigint,text)
TO authenticated;

CREATE TABLE public.demo_sustentos_accesos (
 id_acceso bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 id_sustento uuid NOT NULL REFERENCES public.demo_sustentos_incidencias(id_sustento),
 id_demo uuid NOT NULL REFERENCES public.entornos_demo(id_demo),
 solicitante uuid NOT NULL REFERENCES auth.users(id),
 tipo_evento text NOT NULL DEFAULT 'ENLACE_FIRMADO_EMITIDO'
  CHECK(tipo_evento='ENLACE_FIRMADO_EMITIDO'),
 fecha_acceso timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX demo_sustentos_accesos_demo_idx
 ON public.demo_sustentos_accesos(id_demo,fecha_acceso DESC);
ALTER TABLE public.demo_sustentos_accesos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.demo_sustentos_accesos FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.demo_sustentos_accesos TO authenticated;
CREATE POLICY sustentos_accesos_ver_propietario
ON public.demo_sustentos_accesos FOR SELECT TO authenticated
USING (
 EXISTS(SELECT 1 FROM public.entornos_demo d
  WHERE d.id_demo=demo_sustentos_accesos.id_demo
   AND d.id_usuario=(SELECT auth.uid()))
);

-- Esta RPC se invoca DESPUÉS de firmar una URL, pero ANTES de entregarla.
-- Registra emisión de enlace; no afirma que se haya descargado el archivo.
CREATE OR REPLACE FUNCTION public.auditar_enlace_sustento_demo(p_id_sustento uuid)
RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 v_usuario uuid:=(SELECT auth.uid());
 v_demo uuid;
 v_inc uuid;
 v_id bigint;
BEGIN
 IF v_usuario IS NULL OR p_id_sustento IS NULL THEN
  RAISE EXCEPTION 'Sesión o documento inválido';
 END IF;

 SELECT s.id_demo,s.id_incidencia INTO v_demo,v_inc
 FROM public.demo_sustentos_incidencias s
 WHERE s.id_sustento=p_id_sustento;

 IF v_inc IS NULL OR NOT public.puede_leer_sustento_incidencia(v_inc) THEN
  RAISE EXCEPTION 'Documento no autorizado';
 END IF;

 INSERT INTO public.demo_sustentos_accesos(id_sustento,id_demo,solicitante)
 VALUES(p_id_sustento,v_demo,v_usuario)
 RETURNING id_acceso INTO v_id;
 RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.auditar_enlace_sustento_demo(uuid)
FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.auditar_enlace_sustento_demo(uuid) TO authenticated;
