-- NO APLICAR: migración experimental pendiente de pruebas autorizadas.
-- Fortalecimiento reversible del generador educativo pensionario.
-- Comprueba la cardinalidad y aritmética de todos los snapshots antes del RETURN.
-- No modifica planillas históricas ni tasas legales; PostgreSQL hace rollback
-- automático si cualquiera de las aserciones falla.
CREATE OR REPLACE FUNCTION public.generar_planilla_demo_con_pension(p_periodo date)
 RETURNS TABLE(id_planilla uuid, total_trabajadores integer, total_bruto numeric, total_descuentos_pension numeric, total_neto_estimado numeric)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_usuario uuid := (SELECT auth.uid());
  v_demo uuid;
  v_planilla uuid;
  v_trabajador record;
  v_detalle uuid;
  v_calculo record;
  v_parametros jsonb;
  v_cantidad integer := 0;
  v_total_bruto numeric := 0;
  v_total_descuento numeric := 0;
  v_total_neto numeric := 0;
  v_detalles_confirmados integer;
  v_snapshots_confirmados integer;
  v_filas_invalidas integer;
  v_bruto_confirmado numeric;
  v_descuento_confirmado numeric;
  v_neto_confirmado numeric;
  v_requeridos text[];
BEGIN
  IF v_usuario IS NULL THEN
    RAISE EXCEPTION 'Debe iniciar sesion';
  END IF;
  IF p_periodo IS NULL OR extract(day from p_periodo) <> 1 THEN
    RAISE EXCEPTION 'El periodo debe ser primer dia del mes';
  END IF;

  SELECT d.id_demo INTO v_demo
  FROM public.entornos_demo d
  WHERE d.id_usuario = v_usuario
    AND d.fecha_inicio <= now()
    AND d.fecha_vencimiento > now()
  FOR UPDATE;

  IF v_demo IS NULL THEN
    RAISE EXCEPTION 'Prueba no disponible';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.demo_planillas p
    WHERE p.id_demo=v_demo AND p.periodo=p_periodo
  ) THEN
    RAISE EXCEPTION 'La planilla existente no se recalcula; conserva su historial';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.demo_trabajadores t
    WHERE t.id_demo=v_demo
      AND t.fecha_ingreso < (p_periodo+interval '1 month')::date
  ) THEN
    RAISE EXCEPTION 'No hay trabajadores elegibles';
  END IF;

  -- Hasta implementar prorrateos laborales, no inventar montos a un ingresante
  -- que se incorporó durante el mes.
  IF EXISTS (
    SELECT 1 FROM public.demo_trabajadores t
    WHERE t.id_demo=v_demo
      AND t.fecha_ingreso > p_periodo
      AND t.fecha_ingreso < (p_periodo+interval '1 month')::date
  ) THEN
    RAISE EXCEPTION 'El ingreso a mitad de mes necesita prorrateo, aun no implementado';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.demo_trabajadores t
    WHERE t.id_demo=v_demo
      AND t.fecha_ingreso <= p_periodo
      AND t.sistema_pension NOT IN ('ONP','AFP')
  ) THEN
    RAISE EXCEPTION 'Todos los trabajadores deben tener ONP o AFP';
  END IF;

  -- Bloqueamos trabajadores elegibles para que no cambien su pension
  -- mientras se genera su snapshot.
  PERFORM 1 FROM public.demo_trabajadores t
  WHERE t.id_demo=v_demo AND t.fecha_ingreso<=p_periodo
  ORDER BY t.id_trabajador
  FOR UPDATE;

  INSERT INTO public.demo_planillas(id_demo,periodo)
  VALUES(v_demo,p_periodo)
  RETURNING demo_planillas.id_planilla INTO v_planilla;

  FOR v_trabajador IN
    SELECT t.id_trabajador,t.sueldo,t.sistema_pension::text AS sistema,
      t.afp::text AS afp,t.tipo_comision::text AS tipo_comision
    FROM public.demo_trabajadores t
    WHERE t.id_demo=v_demo AND t.fecha_ingreso<=p_periodo
    ORDER BY t.id_trabajador
  LOOP
    SELECT * INTO STRICT v_calculo
    FROM public.calcular_pension_periodo(
      v_trabajador.sueldo,p_periodo,v_trabajador.sistema,
      v_trabajador.afp,v_trabajador.tipo_comision
    );

    IF v_trabajador.sistema='ONP' THEN
      v_requeridos := ARRAY['ONP_TASA:GENERAL'];
    ELSIF v_trabajador.tipo_comision='FLUJO' THEN
      v_requeridos := ARRAY[
        'AFP_APORTE:GENERAL','AFP_PRIMA:GENERAL',
        'AFP_TOPE_SEGURO:GENERAL',
        'AFP_COMISION_FLUJO:'||v_trabajador.afp
      ];
    ELSE
      v_requeridos := ARRAY[
        'AFP_APORTE:GENERAL','AFP_PRIMA:GENERAL',
        'AFP_TOPE_SEGURO:GENERAL',
        'AFP_COMISION_SALDO:'||v_trabajador.afp
      ];
    END IF;

    SELECT jsonb_agg(jsonb_build_object(
      'id_version',v.id_version,
      'codigo',v.codigo,
      'alcance',v.alcance,
      'valor',v.valor,
      'vigencia_desde',v.vigencia_desde,
      'vigencia_hasta',v.vigencia_hasta
    ) ORDER BY v.codigo,v.alcance)
    INTO v_parametros
    FROM public.parametros_laborales_versiones v
    WHERE v.estado='APROBADO'
      AND p_periodo>=v.vigencia_desde
      AND (v.vigencia_hasta IS NULL OR p_periodo<v.vigencia_hasta)
      AND (v.codigo||':'||v.alcance)=ANY(v_requeridos);

    IF coalesce(jsonb_array_length(v_parametros),0) <>
       cardinality(v_requeridos) THEN
      RAISE EXCEPTION 'Faltan versiones aprobadas para el snapshot';
    END IF;

    INSERT INTO public.demo_planilla_detalle(
      id_demo,id_planilla,id_trabajador,remuneracion_bruta
    ) VALUES(
      v_demo,v_planilla,v_trabajador.id_trabajador,v_trabajador.sueldo
    ) RETURNING demo_planilla_detalle.id_detalle INTO v_detalle;

    INSERT INTO public.demo_pension_snapshots(
      id_detalle,id_demo,sistema_pension,afp,tipo_comision,
      aporte_fondo,prima_seguro,comision_sueldo,descuento_total,
      neto_estimado,comision_anual_saldo_pct,parametros_aplicados
    ) VALUES (
      v_detalle,v_demo,v_trabajador.sistema,
      v_trabajador.afp,v_trabajador.tipo_comision,
      v_calculo.aporte_fondo,v_calculo.prima_seguro,
      v_calculo.comision_sueldo,v_calculo.descuento_total,
      v_calculo.neto_estimado,v_calculo.comision_anual_saldo_pct,
      jsonb_build_object(
        'periodo',p_periodo,
        'remuneracion_bruta',v_trabajador.sueldo,
        'versiones',v_parametros
      )
    );

    v_cantidad := v_cantidad+1;
    v_total_bruto := v_total_bruto+v_trabajador.sueldo;
    v_total_descuento := v_total_descuento+v_calculo.descuento_total;
    v_total_neto := v_total_neto+v_calculo.neto_estimado;
  END LOOP;

  -- Validación final e indivisible: cualquier divergencia aborta la transacción.
  SELECT
    count(dt.id_detalle)::integer,
    count(ps.id_detalle)::integer,
    count(*) FILTER(WHERE ps.id_detalle IS NULL OR ps.neto_estimado<0
      OR abs(round(ps.aporte_fondo+ps.prima_seguro+ps.comision_sueldo,2)
             -round(ps.descuento_total,2))>0.01
      OR abs(round(dt.remuneracion_bruta-ps.descuento_total,2)
             -round(ps.neto_estimado,2))>0.01)::integer,
    coalesce(sum(dt.remuneracion_bruta),0)::numeric,
    coalesce(sum(ps.descuento_total),0)::numeric,
    coalesce(sum(ps.neto_estimado),0)::numeric
  INTO
    v_detalles_confirmados,v_snapshots_confirmados,v_filas_invalidas,
    v_bruto_confirmado,v_descuento_confirmado,v_neto_confirmado
  FROM public.demo_planilla_detalle dt
  LEFT JOIN public.demo_pension_snapshots ps
    ON ps.id_detalle=dt.id_detalle AND ps.id_demo=dt.id_demo
  WHERE dt.id_demo=v_demo AND dt.id_planilla=v_planilla;

  IF v_cantidad=0 OR v_detalles_confirmados<>v_cantidad
     OR v_snapshots_confirmados<>v_cantidad OR v_filas_invalidas<>0
     OR abs(v_bruto_confirmado-v_total_bruto)>0.01
     OR abs(v_descuento_confirmado-v_total_descuento)>0.01
     OR abs(v_neto_confirmado-v_total_neto)>0.01 THEN
    RAISE EXCEPTION 'Simulación inconsistente; se canceló toda la operación'
      USING ERRCODE='23514';
  END IF;

  RETURN QUERY SELECT
    v_planilla,v_cantidad,v_total_bruto,
    v_total_descuento,v_total_neto;
END;
$function$;
