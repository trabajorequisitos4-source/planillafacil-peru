-- PlanillaFácil Perú: bloquear la vía heredada que registra sueldo bruto sin
-- controles pensionarios y sin trazabilidad completa.
-- NO modifica ni elimina planillas históricas existentes.
-- La ruta de simulación pensionaria independiente sigue disponible;
-- NINGUNA simulación se considera apta para pagos oficiales.
CREATE OR REPLACE FUNCTION public.generar_planilla_demo(p_periodo date)
RETURNS TABLE(id_planilla uuid,total_trabajadores integer,total_bruto numeric)
LANGUAGE plpgsql SECURITY INVOKER SET search_path TO ''
AS $$
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'Debe iniciar sesión para consultar planillas'
      USING ERRCODE='28000';
  END IF;
  IF p_periodo IS NULL OR EXTRACT(DAY FROM p_periodo) <> 1 THEN
    RAISE EXCEPTION 'Periodo inválido: seleccione el primer día del mes'
      USING ERRCODE='22023';
  END IF;
  RAISE EXCEPTION
    'Generador antiguo deshabilitado: utiliza el asistente de simulación pensionaria y revisa los controles antes de continuar. No se autorizan pagos oficiales.'
    USING ERRCODE='P0001',HINT='Esta función no crea nuevas planillas ni modifica el historial';
END;
$$;
REVOKE ALL ON FUNCTION public.generar_planilla_demo(date) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.generar_planilla_demo(date) TO authenticated;
COMMENT ON FUNCTION public.generar_planilla_demo(date) IS
  'Obsoleto/bloqueado. Nunca genera nuevas planillas. Historial conservado.';

-- No se modifica generar_planilla_demo_con_pension:
-- aún produce SOLO simulaciones educativas, no una nómina integral.
