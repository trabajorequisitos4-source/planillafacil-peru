-- Sólo revisión de EVIDENCIA, nunca altera matrices de afectación ni autoriza emisión.
CREATE OR REPLACE FUNCTION public.presentar_evidencia_normativa_demo(
 p_id_regla uuid,p_ambito text,p_url text,p_resumen text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_actor uuid:=(SELECT auth.uid());v_demo uuid;v_id uuid;
BEGIN
 IF v_actor IS NULL OR p_id_regla IS NULL
 OR p_ambito IS NULL OR p_ambito NOT IN('ONP','AFP','ESSALUD','RENTA_QUINTA','CTS','GRATIFICACIONES')
 OR p_url IS NULL OR length(p_url)>1000
 OR p_url !~ '^https://[^[:space:]]+$'
 OR p_resumen IS NULL OR length(btrim(p_resumen)) NOT BETWEEN 30 AND 2000 THEN
  RAISE EXCEPTION 'Datos de evidencia inválidos';
 END IF;
 SELECT d.id_demo INTO v_demo FROM public.entornos_demo d
 WHERE d.id_usuario=v_actor AND d.fecha_inicio<=now() AND d.fecha_vencimiento>now()
 FOR UPDATE;
 IF v_demo IS NULL THEN RAISE EXCEPTION 'Demo no disponible'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.conceptos_laborales_reglas_demo
 WHERE id_regla=p_id_regla) THEN
  RAISE EXCEPTION 'Regla no encontrada';
 END IF;
 IF (SELECT count(*) FROM public.demo_expedientes_normativos
 WHERE id_demo=v_demo)>=100 THEN
  RAISE EXCEPTION 'Límite de expedientes demostrativos alcanzado';
 END IF;
 INSERT INTO public.demo_expedientes_normativos
 (id_demo,id_regla,ambito,url_evidencia,resumen,creado_por)
 VALUES(v_demo,p_id_regla,p_ambito,p_url,btrim(p_resumen),v_actor)
 RETURNING id_expediente INTO v_id;
 INSERT INTO public.demo_normativa_auditoria
 (id_demo,id_expediente,accion,actor)
 VALUES(v_demo,v_id,'EXPEDIENTE_CREADO',v_actor);
 RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.presentar_evidencia_normativa_demo(uuid,text,text,text)
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.presentar_evidencia_normativa_demo(uuid,text,text,text)
 TO authenticated;

CREATE OR REPLACE FUNCTION public.listar_evidencias_normativas_demo()
RETURNS TABLE(
 id_expediente uuid,id_demo uuid,codigo text,nombre text,ambito text,
 url_evidencia text,resumen text,estado text,
 comentario_revision text,creado_en timestamptz,revisado_en timestamptz,
 soy_propietario boolean,puedo_revisar boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE v_actor uuid:=(SELECT auth.uid());
BEGIN
 IF v_actor IS NULL THEN RAISE EXCEPTION 'Debe iniciar sesión'; END IF;
 RETURN QUERY SELECT e.id_expediente,e.id_demo,c.codigo,c.nombre,e.ambito,
 e.url_evidencia,e.resumen,e.estado,e.comentario_revision,e.creado_en,e.revisado_en,
 d.id_usuario=v_actor,
 (d.id_usuario<>v_actor AND e.creado_por<>v_actor AND EXISTS(
  SELECT 1 FROM public.demo_validadores_normativos v
  WHERE v.id_demo=e.id_demo AND v.id_usuario=v_actor AND v.activo
  AND v.aceptado_en IS NOT NULL))
 FROM public.demo_expedientes_normativos e
 JOIN public.entornos_demo d ON d.id_demo=e.id_demo
 JOIN public.conceptos_laborales_reglas_demo r ON r.id_regla=e.id_regla
 JOIN public.catalogo_conceptos_laborales_demo c ON c.codigo=r.codigo
 WHERE d.fecha_inicio<=now() AND d.fecha_vencimiento>now()
 AND (d.id_usuario=v_actor OR EXISTS(
  SELECT 1 FROM public.demo_validadores_normativos v
  WHERE v.id_demo=e.id_demo AND v.id_usuario=v_actor AND v.activo
  AND v.aceptado_en IS NOT NULL))
 ORDER BY e.creado_en DESC LIMIT 200;
END;
$$;
REVOKE ALL ON FUNCTION public.listar_evidencias_normativas_demo()
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.listar_evidencias_normativas_demo()
 TO authenticated;

CREATE OR REPLACE FUNCTION public.revisar_evidencia_normativa_demo(
 p_id_expediente uuid,p_decision text,p_comentario text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_actor uuid:=(SELECT auth.uid());v_demo uuid;v_owner uuid;
v_autor uuid;v_estado text;
BEGIN
 IF v_actor IS NULL OR p_id_expediente IS NULL OR p_decision IS NULL
 OR p_decision NOT IN('EVIDENCIA_REVISADA','OBSERVADA','DESCARTADA')
 OR p_comentario IS NULL OR length(p_comentario)>1000
 OR (p_decision IN('OBSERVADA','DESCARTADA')
 AND length(btrim(p_comentario))<10) THEN
  RAISE EXCEPTION 'Decisión o comentario inválidos'; END IF;
 SELECT e.id_demo,e.creado_por INTO v_demo,v_autor
 FROM public.demo_expedientes_normativos e
 WHERE e.id_expediente=p_id_expediente;
 IF v_demo IS NULL THEN RAISE EXCEPTION 'Expediente no disponible'; END IF;
 -- La misma cerradura del entorno serializa revocaciones y decisiones.
 SELECT d.id_usuario INTO v_owner FROM public.entornos_demo d
 WHERE d.id_demo=v_demo AND d.fecha_inicio<=now() AND d.fecha_vencimiento>now()
 FOR UPDATE;
 IF v_owner IS NULL OR v_owner=v_actor OR v_autor=v_actor
 OR NOT EXISTS(SELECT 1 FROM public.demo_validadores_normativos v
 WHERE v.id_demo=v_demo AND v.id_usuario=v_actor AND v.activo
 AND v.aceptado_en IS NOT NULL) THEN
  RAISE EXCEPTION 'No autorizado para revisar evidencia'; END IF;
 SELECT e.estado INTO v_estado FROM public.demo_expedientes_normativos e
 WHERE e.id_expediente=p_id_expediente AND e.id_demo=v_demo FOR UPDATE;
 IF v_estado IS DISTINCT FROM 'PENDIENTE_REVISION' THEN
  RAISE EXCEPTION 'Expediente ya revisado'; END IF;
 UPDATE public.demo_expedientes_normativos SET
 estado=p_decision,revisado_por=v_actor,revisado_en=now(),
 comentario_revision=btrim(p_comentario)
 WHERE id_expediente=p_id_expediente;
 INSERT INTO public.demo_normativa_auditoria
 (id_demo,id_expediente,accion,actor,detalle)
 VALUES(v_demo,p_id_expediente,p_decision,v_actor,btrim(p_comentario));
 RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.revisar_evidencia_normativa_demo(uuid,text,text)
FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.revisar_evidencia_normativa_demo(uuid,text,text)
TO authenticated;

CREATE OR REPLACE FUNCTION public.resumen_validacion_normativa_demo()
RETURNS TABLE(
 codigo text,nombre text,pendientes integer,revisadas integer,
 observadas integer,descartadas integer,habilitado_para_calculo boolean)
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE v_demo uuid;
BEGIN
 IF (SELECT auth.uid()) IS NULL THEN RAISE EXCEPTION 'Debe iniciar sesión'; END IF;
 SELECT d.id_demo INTO v_demo FROM public.entornos_demo d
 WHERE d.id_usuario=(SELECT auth.uid()) AND d.fecha_inicio<=now()
 AND d.fecha_vencimiento>now();
 IF v_demo IS NULL THEN RAISE EXCEPTION 'Demo no disponible'; END IF;
 RETURN QUERY SELECT c.codigo,c.nombre,
 count(e.id_expediente) FILTER(WHERE e.estado='PENDIENTE_REVISION')::integer,
 count(e.id_expediente) FILTER(WHERE e.estado='EVIDENCIA_REVISADA')::integer,
 count(e.id_expediente) FILTER(WHERE e.estado='OBSERVADA')::integer,
 count(e.id_expediente) FILTER(WHERE e.estado='DESCARTADA')::integer,
 false
 FROM public.catalogo_conceptos_laborales_demo c
 JOIN public.conceptos_laborales_reglas_demo r ON r.codigo=c.codigo
 LEFT JOIN public.demo_expedientes_normativos e ON e.id_regla=r.id_regla AND e.id_demo=v_demo
 GROUP BY c.codigo,c.nombre
 ORDER BY c.codigo;
END;
$$;
REVOKE ALL ON FUNCTION public.resumen_validacion_normativa_demo()
FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.resumen_validacion_normativa_demo()
TO authenticated;
