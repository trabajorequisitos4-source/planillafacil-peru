-- PlanillaFácil Perú — resumen seguro de pendientes por periodo, solo informativo.
-- Backend aislado: no cambia configuraciones de Supabase Free ni escribe planillas.
-- SECURITY INVOKER + auth.uid + id_demo del dueño + políticas RLS.
CREATE OR REPLACE FUNCTION public.resumen_pendientes_planilla_demo(p_periodo date)
RETURNS TABLE(
  codigo text, prioridad integer, estado text, cantidad integer,
  mensaje text, siguiente_paso text, bloquea_emision boolean
)
LANGUAGE plpgsql STABLE SECURITY INVOKER
SET search_path TO ''
AS $$
DECLARE
  v_usuario uuid := (SELECT auth.uid());
  v_demo uuid;
  v_trabajadores integer := 0;
  v_pension_pendiente integer := 0;
  v_cambios integer := 0;
  v_bloqueos integer := 0;
  v_temas integer := 0;
BEGIN
  IF v_usuario IS NULL THEN
    RAISE EXCEPTION 'Debe iniciar sesión' USING ERRCODE='28000';
  END IF;
  IF p_periodo IS NULL OR EXTRACT(DAY FROM p_periodo) <> 1 THEN
    RAISE EXCEPTION 'El periodo debe ser el primer día de un mes' USING ERRCODE='22023';
  END IF;

  SELECT d.id_demo INTO v_demo
  FROM public.entornos_demo d
  WHERE d.id_usuario=v_usuario
    AND d.fecha_inicio<=now() AND d.fecha_vencimiento>now();

  IF v_demo IS NULL THEN
    RAISE EXCEPTION 'Demostración no disponible o vencida' USING ERRCODE='42501';
  END IF;

  SELECT count(*)::integer,
         count(*) FILTER(WHERE t.sistema_pension IS NULL
                         OR t.sistema_pension NOT IN ('ONP','AFP'))::integer
  INTO v_trabajadores,v_pension_pendiente
  FROM public.demo_trabajadores t
  WHERE t.id_demo=v_demo
    AND t.fecha_ingreso < (p_periodo+INTERVAL '1 month')::date;

  RETURN QUERY SELECT
    'TRABAJADORES'::text, 10,
    CASE WHEN v_trabajadores=0 THEN 'PENDIENTE' ELSE 'INFORMATIVO' END::text,
    v_trabajadores,
    ('Trabajadores elegibles en el mes: '||v_trabajadores)::text,
    'Revisa el listado de personal y sus fechas de ingreso.'::text,
    v_trabajadores=0;

  RETURN QUERY SELECT
    'PENSIONES_SIN_CONFIGURAR'::text, 20,
    CASE WHEN v_pension_pendiente>0 THEN 'PENDIENTE' ELSE 'CORRECTO' END::text,
    v_pension_pendiente,
    ('Personas sin ONP/AFP configurada: '||v_pension_pendiente)::text,
    'Completa y verifica el sistema de pensiones de cada trabajador.'::text,
    v_pension_pendiente>0;

  SELECT count(*) FILTER(WHERE c.bloquea_emision)::integer,
         count(*) FILTER(WHERE c.estado='REQUIERE_REVISION')::integer
  INTO v_bloqueos,v_cambios
  FROM public.control_calidad_planilla_demo(p_periodo) c;

  RETURN QUERY SELECT
    'CONTROL_CALIDAD'::text,30,
    CASE WHEN v_bloqueos>0 THEN 'BLOQUEADO'
         WHEN v_cambios>0 THEN 'REQUIERE_REVISION'
         ELSE 'INFORMATIVO' END::text,
    coalesce(v_bloqueos,0)+coalesce(v_cambios,0),
    ('Controles bloqueantes: '||coalesce(v_bloqueos,0)||
     '. Revisiones pendientes: '||coalesce(v_cambios,0))::text,
    'Abre Control de calidad y resuelve las incidencias del periodo.'::text,
    coalesce(v_bloqueos,0)>0;

  SELECT count(DISTINCT b.tema)::integer INTO v_temas
  FROM public.brechas_motor_laboral_demo(p_periodo,NULL::uuid) b
  WHERE NOT b.listo_para_pago;

  RETURN QUERY SELECT
    'BRECHAS_LABORALES'::text,40,
    CASE WHEN v_temas>0 THEN 'PENDIENTE' ELSE 'INFORMATIVO' END::text,
    v_temas,
    ('Áreas legales sin validación completa: '||v_temas)::text,
    'Comprueba régimen, EsSalud, quinta categoría, gratificaciones, CTS y demás requisitos con sustento.'::text,
    v_temas>0;

  -- Invariante no negociable: ninguna planilla demo autoriza un pago real.
  RETURN QUERY SELECT
    'EMISION_OFICIAL'::text,100,'BLOQUEADO'::text,1,
    'NO APTO PARA PAGO: el motor laboral integral sigue sin aprobación.'::text,
    'No pagar remuneraciones ni emitir declaraciones basándose en esta simulación.'::text,
    true;
END;
$$;

REVOKE ALL ON FUNCTION public.resumen_pendientes_planilla_demo(date)
  FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.resumen_pendientes_planilla_demo(date)
  TO authenticated;

COMMENT ON FUNCTION public.resumen_pendientes_planilla_demo(date) IS
  'Diagnóstico educativo de pendientes por periodo: solo datos de la cuenta, no emite planillas ni autoriza pagos.';

