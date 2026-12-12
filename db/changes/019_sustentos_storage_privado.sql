-- Replica de migración aplicada en Supabase: sustentos_incidencias_storage_privado_v1.
-- En una base nueva, requiere las migraciones anteriores.
-- Expedientes con archivos privados de prueba; no son constancias legales.
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES ('sustentos-incidencias-demo','sustentos-incidencias-demo',false,5242880,
 ARRAY['application/pdf','image/jpeg','image/png'])
ON CONFLICT(id) DO NOTHING;

CREATE TABLE public.demo_sustentos_incidencias (
 id_sustento uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 id_incidencia uuid NOT NULL REFERENCES public.demo_incidencias_asistencia(id_incidencia),
 id_demo uuid NOT NULL REFERENCES public.entornos_demo(id_demo),
 ruta_storage text NOT NULL UNIQUE,
 nombre_archivo text NOT NULL CHECK(length(nombre_archivo) BETWEEN 1 AND 180),
 tipo_mime text NOT NULL CHECK(tipo_mime IN ('application/pdf','image/jpeg','image/png')),
 tamano_bytes bigint NOT NULL CHECK(tamano_bytes BETWEEN 1 AND 5242880),
 descripcion text NOT NULL DEFAULT '' CHECK(length(descripcion)<=500),
 subido_por uuid NOT NULL REFERENCES auth.users(id),
 creado_en timestamptz NOT NULL DEFAULT now(),
 CONSTRAINT ruta_privada_sustento CHECK(left(ruta_storage,length(id_demo::text||'/'||id_incidencia::text||'/'))
  =id_demo::text||'/'||id_incidencia::text||'/')
);
CREATE INDEX sustento_incidencia_idx ON public.demo_sustentos_incidencias(id_incidencia);
ALTER TABLE public.demo_sustentos_incidencias ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.demo_sustentos_incidencias FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.demo_sustentos_incidencias TO authenticated;

CREATE OR REPLACE FUNCTION public.puede_leer_sustento_incidencia(p_id_incidencia uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT (SELECT auth.uid()) IS NOT NULL AND EXISTS(
 SELECT 1 FROM public.demo_incidencias_asistencia i
 JOIN public.entornos_demo d ON d.id_demo=i.id_demo
 WHERE i.id_incidencia=p_id_incidencia
 AND d.fecha_inicio<=now() AND d.fecha_vencimiento>now()
 AND (
   d.id_usuario=(SELECT auth.uid())
   OR EXISTS(SELECT 1 FROM public.demo_revisores_autorizados a
      WHERE a.id_demo=d.id_demo
       AND a.id_revisor=(SELECT auth.uid())
       AND a.activo AND a.aceptado_en IS NOT NULL)
 )
 );
$$;
REVOKE ALL ON FUNCTION public.puede_leer_sustento_incidencia(uuid)
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.puede_leer_sustento_incidencia(uuid) TO authenticated;

CREATE POLICY sustento_metadata_leer ON public.demo_sustentos_incidencias
FOR SELECT TO authenticated
USING(public.puede_leer_sustento_incidencia(id_incidencia));

-- Storage path: <demo_uuid>/<incidencia_uuid>/<file_uuid>.<ext>.
-- Solo dueño de la demo activa puede subir antes de una decisión.
CREATE POLICY demo_sustento_subir ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
 bucket_id='sustentos-incidencias-demo'
 AND array_length(storage.foldername(name),1)=2
 AND EXISTS(
 SELECT 1 FROM public.demo_incidencias_asistencia i
 JOIN public.entornos_demo d ON d.id_demo=i.id_demo
 JOIN public.demo_incidencias_revisiones r ON r.id_incidencia=i.id_incidencia
 WHERE d.id_usuario=(SELECT auth.uid())
 AND d.fecha_inicio<=now() AND d.fecha_vencimiento>now()
 AND r.estado='PENDIENTE'
 AND (storage.foldername(name))[1]=d.id_demo::text
 AND (storage.foldername(name))[2]=i.id_incidencia::text
 )
);
-- Lectura de objetos solo vinculados a metadata registrada y permiso vigente.
CREATE POLICY demo_sustento_leer ON storage.objects FOR SELECT TO authenticated
USING(
 bucket_id='sustentos-incidencias-demo'
 AND EXISTS(
   SELECT 1 FROM public.demo_sustentos_incidencias s
   WHERE s.ruta_storage=name
   AND public.puede_leer_sustento_incidencia(s.id_incidencia)
 )
);
-- Permitir al dueño limpiar únicamente archivos sin expediente registrado,
-- jamás archivos ya vinculados a una incidencia.
CREATE POLICY demo_sustento_limpiar_huerfano ON storage.objects FOR DELETE TO authenticated
USING(
 bucket_id='sustentos-incidencias-demo'
 AND NOT EXISTS(
  SELECT 1 FROM public.demo_sustentos_incidencias s WHERE s.ruta_storage=name
 )
 AND EXISTS(
 SELECT 1 FROM public.demo_incidencias_asistencia i
 JOIN public.entornos_demo d ON d.id_demo=i.id_demo
 WHERE d.id_usuario=(SELECT auth.uid())
 AND (storage.foldername(name))[1]=d.id_demo::text
 AND (storage.foldername(name))[2]=i.id_incidencia::text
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
DECLARE v_usuario uuid:=(SELECT auth.uid());v_demo uuid;v_estado text;
v_objeto record;v_id uuid;v_nombre text;
BEGIN
 IF v_usuario IS NULL OR p_id_incidencia IS NULL
 OR p_ruta_storage IS NULL OR p_nombre_archivo IS NULL
 OR length(p_nombre_archivo) NOT BETWEEN 1 AND 180
 OR p_tipo_mime NOT IN ('application/pdf','image/jpeg','image/png')
 OR p_tipo_mime IS NULL
 OR p_tamano_bytes NOT BETWEEN 1 AND 5242880 OR p_tamano_bytes IS NULL
 OR p_descripcion IS NULL OR length(p_descripcion)>500 THEN
  RAISE EXCEPTION 'Metadatos de sustento inválidos'; END IF;

 SELECT i.id_demo INTO v_demo FROM public.demo_incidencias_asistencia i
 JOIN public.entornos_demo d ON d.id_demo=i.id_demo
 WHERE i.id_incidencia=p_id_incidencia
 AND d.id_usuario=v_usuario
 AND d.fecha_inicio<=now() AND d.fecha_vencimiento>now()
 FOR UPDATE OF d;
 IF v_demo IS NULL THEN RAISE EXCEPTION 'Incidencia ajena o demo vencida'; END IF;
 SELECT estado INTO v_estado FROM public.demo_incidencias_revisiones
 WHERE id_incidencia=p_id_incidencia FOR UPDATE;
 IF v_estado<>'PENDIENTE' THEN RAISE EXCEPTION 'No se adjunta a incidencias revisadas'; END IF;
 IF p_ruta_storage NOT LIKE v_demo::text||'/'||p_id_incidencia::text||'/%'
 OR p_ruta_storage LIKE '%..%' OR length(p_ruta_storage)>230 THEN
  RAISE EXCEPTION 'Ruta de archivo inválida'; END IF;

 SELECT o.name,o.metadata INTO v_objeto FROM storage.objects o
 WHERE o.bucket_id='sustentos-incidencias-demo' AND o.name=p_ruta_storage;
 IF v_objeto.name IS NULL THEN
  RAISE EXCEPTION 'El archivo privado todavía no existe'; END IF;
 IF coalesce((v_objeto.metadata->>'size')::bigint,-1)<>p_tamano_bytes
 OR coalesce(v_objeto.metadata->>'mimetype','')<>p_tipo_mime THEN
  RAISE EXCEPTION 'Archivo y metadatos no coinciden'; END IF;

 INSERT INTO public.demo_sustentos_incidencias(
 id_incidencia,id_demo,ruta_storage,nombre_archivo,tipo_mime,
 tamano_bytes,descripcion,subido_por)
 VALUES(p_id_incidencia,v_demo,p_ruta_storage,p_nombre_archivo,p_tipo_mime,
 p_tamano_bytes,btrim(p_descripcion),v_usuario)
 RETURNING id_sustento INTO v_id;
 RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.registrar_sustento_incidencia_demo(uuid,text,text,text,bigint,text)
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.registrar_sustento_incidencia_demo(uuid,text,text,text,bigint,text)
 TO authenticated;
