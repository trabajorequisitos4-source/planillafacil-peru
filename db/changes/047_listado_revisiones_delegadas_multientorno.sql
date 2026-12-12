-- PlanillaFácil Perú | Corrección de consulta de revisiones delegadas
-- Problema: el RPC elegía el entorno propio antes que el delegado;
-- un revisor que tenía su propia demo veía cero casos ajenos aun tras aceptar.
-- Ahora devuelve todos los entornos que el actor puede leer (propio o delegado
-- activo y aceptado). No concede aprobación al propietario ni al registrador.
CREATE OR REPLACE FUNCTION public.listar_revision_incidencias_demo(p_periodo date)
RETURNS TABLE(
  id_incidencia uuid, id_demo uuid, fecha date, trabajador text,
  tipo text, minutos_tardanza integer, observacion text,
  estado text, comentario text, revisado_en timestamptz,
  puede_revisar boolean, puede_delegar boolean
)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO ''
AS $fn$
DECLARE
  v_usuario uuid := (SELECT auth.uid());
BEGIN
  IF v_usuario IS NULL OR p_periodo IS NULL
     OR extract(day FROM p_periodo) <> 1 THEN
    RAISE EXCEPTION 'Sesión o periodo inválido';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.entornos_demo d
    WHERE d.fecha_inicio <= now() AND d.fecha_vencimiento > now()
      AND (
        d.id_usuario = v_usuario
        OR EXISTS (
          SELECT 1 FROM public.demo_revisores_autorizados a
          WHERE a.id_demo=d.id_demo AND a.id_revisor=v_usuario
            AND a.activo AND a.aceptado_en IS NOT NULL
        )
      )
  ) THEN
    RAISE EXCEPTION 'Sin permisos de revisión en una demo activa';
  END IF;

  RETURN QUERY
  SELECT
    i.id_incidencia, i.id_demo, i.fecha,
    (t.nombres || ' ' || t.apellidos)::text,
    i.tipo, i.minutos_tardanza, i.observacion,
    r.estado, r.comentario, r.revisado_en,
    (
      d.id_usuario <> v_usuario
      AND i.registrado_por <> v_usuario
      AND EXISTS (
        SELECT 1 FROM public.demo_revisores_autorizados a
        WHERE a.id_demo=d.id_demo AND a.id_revisor=v_usuario
          AND a.activo AND a.aceptado_en IS NOT NULL
      )
      AND NOT EXISTS (
        SELECT 1 FROM public.demo_periodos_asistencia p
        WHERE p.id_demo=d.id_demo
          AND p.periodo=date_trunc('month',i.fecha::timestamp)::date
          AND p.estado='CERRADO'
      )
    ) AS puede_revisar,
    (d.id_usuario = v_usuario) AS puede_delegar
  FROM public.demo_incidencias_asistencia i
  JOIN public.demo_trabajadores t
    ON t.id_trabajador=i.id_trabajador AND t.id_demo=i.id_demo
  JOIN public.demo_incidencias_revisiones r
    ON r.id_incidencia=i.id_incidencia AND r.id_demo=i.id_demo
  JOIN public.entornos_demo d
    ON d.id_demo=i.id_demo
  WHERE d.fecha_inicio <= now() AND d.fecha_vencimiento > now()
    AND i.fecha >= p_periodo
    AND i.fecha < (p_periodo + INTERVAL '1 month')::date
    AND (
      d.id_usuario=v_usuario
      OR EXISTS (
        SELECT 1 FROM public.demo_revisores_autorizados a
        WHERE a.id_demo=d.id_demo AND a.id_revisor=v_usuario
          AND a.activo AND a.aceptado_en IS NOT NULL
      )
    )
  ORDER BY i.fecha DESC,t.apellidos,t.nombres;
END;
$fn$;

REVOKE ALL ON FUNCTION public.listar_revision_incidencias_demo(date)
  FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.listar_revision_incidencias_demo(date)
  TO authenticated;

COMMENT ON FUNCTION public.listar_revision_incidencias_demo(date) IS
  'Lista incidencias propias o de entornos con delegación activa y aceptada. Nunca permite autoaprobación.';
