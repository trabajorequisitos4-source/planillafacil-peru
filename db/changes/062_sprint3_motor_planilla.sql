-- Sprint 3 · RF008 Motor de cálculo y ciclo de la planilla (HU029–HU033). Reejecutable.
BEGIN;

-- Impuesto anual de quinta categoría: deducción de 7 UIT y tramos de 8, 14, 17, 20 y 30 %.
CREATE OR REPLACE FUNCTION app_private.impuesto_anual_quinta(p_renta numeric, p_uit numeric)
RETURNS numeric LANGUAGE sql IMMUTABLE SET search_path TO '' AS $fn$
  SELECT round(
      least(n, 5*p_uit) * 0.08
    + greatest(least(n, 20*p_uit) - 5*p_uit, 0) * 0.14
    + greatest(least(n, 35*p_uit) - 20*p_uit, 0) * 0.17
    + greatest(least(n, 45*p_uit) - 35*p_uit, 0) * 0.20
    + greatest(n - 45*p_uit, 0) * 0.30, 2)
  FROM (SELECT greatest(p_renta - 7*p_uit, 0) AS n) x
$fn$;

-- p_retenido: retenciones de los meses que SUNAT permite descontar según el mes (ver mes_tope_retenciones).
CREATE OR REPLACE FUNCTION app_private.retencion_quinta(
  p_mes int, p_uit numeric, p_renta_ordinaria numeric, p_extraordinario numeric, p_retenido numeric, p_cierre boolean DEFAULT false)
RETURNS numeric LANGUAGE sql IMMUTABLE SET search_path TO '' AS $fn$
  SELECT CASE
    WHEN p_mes = 12 OR p_cierre THEN greatest(total - p_retenido, 0)
    ELSE round(greatest(ordinario - p_retenido, 0)
         / CASE WHEN p_mes <= 3 THEN 12 WHEN p_mes = 4 THEN 9 WHEN p_mes <= 7 THEN 8 WHEN p_mes = 8 THEN 5 ELSE 4 END, 2)
         + (total - ordinario) END
  FROM (SELECT app_private.impuesto_anual_quinta(p_renta_ordinaria, p_uit) AS ordinario,
               app_private.impuesto_anual_quinta(p_renta_ordinaria + p_extraordinario, p_uit) AS total) x
$fn$;

CREATE OR REPLACE FUNCTION app_private.mes_tope_retenciones(p_mes int)
RETURNS int LANGUAGE sql IMMUTABLE SET search_path TO '' AS $fn$
  SELECT CASE WHEN p_mes <= 3 THEN 0 WHEN p_mes = 4 THEN 3 WHEN p_mes <= 7 THEN 4 WHEN p_mes = 8 THEN 7
              WHEN p_mes <= 11 THEN 8 ELSE 11 END
$fn$;

-- Gratificaciones de julio y diciembre que faltan pagar (sin la bonificación extraordinaria, que se grava al pagarse).
CREATE OR REPLACE FUNCTION app_private.gratificaciones_por_pagar(p_regimen text, p_mensual numeric, p_periodo date, p_ingreso date)
RETURNS numeric LANGUAGE sql IMMUTABLE SET search_path TO '' AS $fn$
  SELECT round(
    p_mensual * CASE p_regimen WHEN 'GENERAL_728' THEN 1 WHEN 'PEQUENA_REMYPE' THEN 0.5 ELSE 0 END * (
      -- julio (enero a junio)
      CASE WHEN extract(month FROM p_periodo) <= 7
        THEN greatest(0, 7 - greatest(1, CASE WHEN extract(year FROM p_ingreso) < extract(year FROM p_periodo) THEN 1
              ELSE extract(month FROM p_ingreso)::int + CASE WHEN extract(day FROM p_ingreso) > 1 THEN 1 ELSE 0 END END)) / 6.0
        ELSE 0 END
      -- diciembre (julio a diciembre)
      + greatest(0, 13 - greatest(7, CASE WHEN extract(year FROM p_ingreso) < extract(year FROM p_periodo) THEN 1
              ELSE extract(month FROM p_ingreso)::int + CASE WHEN extract(day FROM p_ingreso) > 1 THEN 1 ELSE 0 END END)) / 6.0
    ), 2)
$fn$;

CREATE OR REPLACE FUNCTION app_private.parametro_mes(p_codigo text, p_periodo date)
RETURNS numeric LANGUAGE plpgsql STABLE SET search_path TO '' AS $fn$
DECLARE v numeric;
BEGIN
  SELECT valor INTO v FROM public.demo_parametros_legales_referencia
  WHERE codigo = p_codigo AND vigente_desde <= p_periodo AND vigente_hasta > p_periodo;
  IF v IS NULL THEN
    RAISE EXCEPTION 'Falta registrar el parámetro % para %', p_codigo, to_char(p_periodo, 'MM/YYYY') USING ERRCODE = '22023';
  END IF;
  RETURN v;
END;
$fn$;

CREATE OR REPLACE FUNCTION app_private.calcular_detalle_planilla(p_id_planilla uuid, p_id_trabajador uuid)
RETURNS void LANGUAGE plpgsql SET search_path TO '' AS $fn$
DECLARE
  pl public.planillas; t public.trabajadores; h public.historial_laboral; pen record;
  v_ini date; v_fin date; v_mes int; v_dias int;
  v_rmv numeric; v_uit numeric; v_fam numeric; v_he25 numeric; v_he35 numeric; v_essalud numeric;
  v_ausencias numeric; v_minutos numeric; n25 numeric; n35 numeric; v_bono numeric; v_desc numeric;
  v_basico numeric; v_asignacion numeric; v_hora numeric; m_basico numeric; m_25 numeric; m_35 numeric;
  v_ingresos numeric; v_mensual numeric; v_previos numeric; v_retenido numeric; v_grati numeric;
  v_ordinaria numeric; v_quinta numeric; v_cierre boolean; v_descuentos numeric; v_aporte numeric;
  v_meses_sin_datos int; v_aviso text; v_detalle uuid;
BEGIN
  SELECT * INTO pl FROM public.planillas WHERE id_planilla = p_id_planilla;
  SELECT * INTO t FROM public.trabajadores WHERE id_trabajador = p_id_trabajador;
  v_ini := pl.periodo; v_fin := (v_ini + interval '1 month - 1 day')::date; v_mes := extract(month FROM v_ini);
  -- 1. Parámetros vigentes en el mes
  v_rmv := app_private.parametro_mes('RMV', v_ini);
  v_uit := app_private.parametro_mes('UIT', v_ini);
  v_fam := app_private.parametro_mes('ASIGNACION_FAMILIAR_FRACCION', v_ini);
  v_he25 := app_private.parametro_mes('HORA_EXTRA_1_2', v_ini);
  v_he35 := app_private.parametro_mes('HORA_EXTRA_3_MAS', v_ini);
  v_essalud := app_private.parametro_mes('ESSALUD_TASA', v_ini);
  -- 2. Condiciones vigentes (las últimas del mes) y remuneración por tramos
  SELECT * INTO h FROM public.historial_laboral
  WHERE id_trabajador = p_id_trabajador AND vigente_desde <= v_fin AND (vigente_hasta IS NULL OR vigente_hasta > v_ini)
  ORDER BY vigente_desde DESC LIMIT 1;
  IF h.id_historial IS NULL THEN
    RAISE EXCEPTION '% % no tiene condiciones laborales en el mes', t.nombres, t.apellidos USING ERRCODE = '22023';
  END IF;
  v_dias := app_private.dias_del_mes(v_ini, t.fecha_ingreso, t.fecha_cese);
  SELECT coalesce(sum(x.sueldo_basico / 30 * app_private.dias_del_mes(v_ini, greatest(x.vigente_desde, t.fecha_ingreso),
           least(coalesce(x.vigente_hasta - 1, t.fecha_cese), coalesce(t.fecha_cese, x.vigente_hasta - 1)))), 0)
    INTO v_basico
  FROM public.historial_laboral x
  WHERE x.id_trabajador = p_id_trabajador AND x.vigente_desde <= v_fin AND (x.vigente_hasta IS NULL OR x.vigente_hasta > v_ini);
  -- 3. Novedades del mes
  SELECT coalesce(sum(cantidad) FILTER (WHERE tipo IN ('FALTA','LICENCIA_SIN_GOCE')), 0),
         coalesce(sum(cantidad) FILTER (WHERE tipo = 'TARDANZA'), 0),
         coalesce(sum(cantidad) FILTER (WHERE tipo = 'HORA_EXTRA_25'), 0),
         coalesce(sum(cantidad) FILTER (WHERE tipo = 'HORA_EXTRA_35'), 0),
         coalesce(sum(monto) FILTER (WHERE tipo = 'BONO'), 0),
         coalesce(sum(monto) FILTER (WHERE tipo = 'DESCUENTO'), 0)
    INTO v_ausencias, v_minutos, n25, n35, v_bono, v_desc
  FROM public.novedades WHERE id_trabajador = p_id_trabajador AND periodo = v_ini AND estado = 'VIGENTE';
  v_ausencias := least(v_ausencias, v_dias);
  -- 4. Ingresos
  v_asignacion := CASE WHEN h.regimen_trabajador = 'GENERAL_728' AND t.tiene_hijos AND v_dias > v_ausencias THEN round(v_rmv * v_fam, 2) ELSE 0 END;
  v_hora := (h.sueldo_basico + v_asignacion) / 30 / 8;
  m_basico := round(greatest(CASE WHEN v_ausencias = v_dias THEN 0
                ELSE v_basico - h.sueldo_basico / 30 * v_ausencias - h.sueldo_basico / 30 / 8 / 60 * v_minutos END, 0), 2);
  m_25 := round(v_hora * (1 + v_he25) * n25, 2);
  m_35 := round(v_hora * (1 + v_he35) * n35, 2);
  v_ingresos := m_basico + v_asignacion + m_25 + m_35 + v_bono;
  -- 5. Pensión con las tasas aprobadas del mes
  SELECT * INTO STRICT pen FROM public.calcular_pension_periodo(v_ingresos, v_ini, h.sistema_pension, h.codigo_afp,
    CASE h.tipo_comision WHEN 'MIXTA' THEN 'SALDO' ELSE h.tipo_comision END);
  -- 6. Quinta categoría: lo ya pagado en el año, este mes, los sueldos y las gratificaciones que faltan
  v_cierre := t.fecha_cese IS NOT NULL AND t.fecha_cese <= v_fin;
  v_mensual := h.sueldo_basico + CASE WHEN h.regimen_trabajador = 'GENERAL_728' AND t.tiene_hijos THEN round(v_rmv * v_fam, 2) ELSE 0 END;
  SELECT coalesce((SELECT sum(c.monto) FROM public.planillas p JOIN public.detalle_planilla d USING (id_planilla)
                   JOIN public.detalle_concepto c USING (id_detalle) JOIN public.conceptos_planilla k USING (codigo_concepto)
                   WHERE d.id_trabajador = p_id_trabajador AND p.estado <> 'BORRADOR' AND k.afecto_quinta
                     AND p.periodo >= date_trunc('year', v_ini) AND p.periodo < v_ini), 0)
       + coalesce((SELECT sum(monto) FROM public.novedades WHERE id_trabajador = p_id_trabajador AND estado = 'VIGENTE'
                   AND tipo = 'INGRESO_ANTERIOR' AND periodo >= date_trunc('year', v_ini) AND periodo < v_ini), 0)
    INTO v_previos;
  SELECT coalesce((SELECT sum(c.monto) FROM public.planillas p JOIN public.detalle_planilla d USING (id_planilla)
                   JOIN public.detalle_concepto c USING (id_detalle)
                   WHERE d.id_trabajador = p_id_trabajador AND p.estado <> 'BORRADOR' AND c.codigo_concepto = '0605'
                     AND p.periodo >= date_trunc('year', v_ini)
                     AND extract(month FROM p.periodo) <= app_private.mes_tope_retenciones(v_mes) AND p.periodo < v_ini), 0)
       + coalesce((SELECT sum(monto) FROM public.novedades WHERE id_trabajador = p_id_trabajador AND estado = 'VIGENTE'
                   AND tipo = 'RETENCION_ANTERIOR' AND periodo >= date_trunc('year', v_ini) AND periodo < v_ini
                   AND extract(month FROM periodo) <= app_private.mes_tope_retenciones(v_mes)), 0)
    INTO v_retenido;
  v_grati := CASE WHEN v_cierre THEN 0 ELSE app_private.gratificaciones_por_pagar(h.regimen_trabajador, v_mensual, v_ini, t.fecha_ingreso) END;
  v_ordinaria := v_previos + (v_ingresos - v_bono) + CASE WHEN v_cierre THEN 0 ELSE v_mensual * (12 - v_mes) END + v_grati;
  v_quinta := app_private.retencion_quinta(v_mes, v_uit, v_ordinaria, v_bono, v_retenido, v_cierre);
  -- Aviso: meses del año trabajados sin ingresos registrados
  SELECT count(*) INTO v_meses_sin_datos
  FROM generate_series(greatest(date_trunc('year', v_ini)::date, date_trunc('month', t.fecha_ingreso)::date), v_ini - 1, interval '1 month') m
  WHERE NOT EXISTS (SELECT 1 FROM public.planillas p JOIN public.detalle_planilla d USING (id_planilla)
                    WHERE d.id_trabajador = p_id_trabajador AND p.periodo = m::date AND p.estado <> 'BORRADOR')
    AND NOT EXISTS (SELECT 1 FROM public.novedades WHERE id_trabajador = p_id_trabajador AND periodo = m::date
                    AND tipo = 'INGRESO_ANTERIOR' AND estado = 'VIGENTE');
  IF v_meses_sin_datos > 0 THEN
    v_aviso := format('Quinta categoría: faltan los ingresos de %s mes(es) del año. Regístrelos como ingreso anterior.', v_meses_sin_datos);
  END IF;
  -- 7. Neto y aporte del empleador
  v_descuentos := pen.descuento_total + v_quinta + v_desc;
  IF v_descuentos > v_ingresos THEN
    RAISE EXCEPTION 'Los descuentos de % % superan sus ingresos', t.nombres, t.apellidos USING ERRCODE = '22023';
  END IF;
  v_aporte := CASE WHEN h.regimen_trabajador = 'MICRO_REMYPE' THEN 15 ELSE round(greatest(v_ingresos, v_rmv) * v_essalud, 2) END;

  INSERT INTO public.detalle_planilla (id_planilla, id_trabajador, id_historial, regimen_trabajador, sueldo_basico,
    sistema_pension, codigo_afp, tipo_comision, dias_laborados, total_ingresos, total_descuentos, neto_a_pagar,
    aporte_empleador, sustento_quinta, aviso)
  VALUES (p_id_planilla, p_id_trabajador, h.id_historial, h.regimen_trabajador, h.sueldo_basico, h.sistema_pension,
    h.codigo_afp, h.tipo_comision, v_dias - v_ausencias, v_ingresos, v_descuentos, v_ingresos - v_descuentos, v_aporte,
    jsonb_build_object('renta_ordinaria', v_ordinaria, 'extraordinario', v_bono, 'deduccion', 7 * v_uit,
      'impuesto_anual', app_private.impuesto_anual_quinta(v_ordinaria + v_bono, v_uit), 'retenido_descontable', v_retenido), v_aviso)
  RETURNING id_detalle INTO v_detalle;

  INSERT INTO public.detalle_concepto (id_detalle, codigo_concepto, base_calculo, tasa, cantidad, monto)
  SELECT v_detalle, c.codigo, c.base, c.tasa, c.cant, c.monto FROM (VALUES
    ('0121', h.sueldo_basico, NULL::numeric, (v_dias - v_ausencias)::numeric, m_basico),
    ('0201', v_rmv, v_fam, NULL, v_asignacion),
    ('0105', round(v_hora, 2), v_he25, n25, m_25),
    ('0106', round(v_hora, 2), v_he35, n35, m_35),
    ('0306', NULL, NULL, NULL, v_bono),
    ('0607', v_ingresos, CASE WHEN h.sistema_pension = 'ONP' THEN round(pen.aporte_fondo / nullif(v_ingresos, 0), 4) END, NULL,
             CASE WHEN h.sistema_pension = 'ONP' THEN pen.aporte_fondo ELSE 0 END),
    ('0608', v_ingresos, NULL, NULL, CASE WHEN h.sistema_pension = 'AFP' THEN pen.aporte_fondo ELSE 0 END),
    ('0606', v_ingresos, NULL, NULL, pen.prima_seguro),
    ('0601', v_ingresos, NULL, NULL, pen.comision_sueldo),
    ('0605', v_ordinaria + v_bono, NULL, NULL, v_quinta),
    ('0706', NULL, NULL, NULL, v_desc),
    (CASE WHEN h.regimen_trabajador = 'MICRO_REMYPE' THEN 'SIS' ELSE '0804' END,
     CASE WHEN h.regimen_trabajador = 'MICRO_REMYPE' THEN NULL ELSE greatest(v_ingresos, v_rmv) END,
     CASE WHEN h.regimen_trabajador = 'MICRO_REMYPE' THEN NULL ELSE v_essalud END, NULL, v_aporte)
  ) AS c(codigo, base, tasa, cant, monto)
  WHERE c.monto > 0;
END;
$fn$;

-- Calcula todas las líneas de un borrador y sus totales.
CREATE OR REPLACE FUNCTION app_private.llenar_planilla(p_id_planilla uuid)
RETURNS void LANGUAGE plpgsql SET search_path TO '' AS $fn$
DECLARE pl public.planillas; v_fin date; r record; n int := 0;
BEGIN
  SELECT * INTO pl FROM public.planillas WHERE id_planilla = p_id_planilla;
  v_fin := (pl.periodo + interval '1 month - 1 day')::date;
  DELETE FROM public.detalle_planilla WHERE id_planilla = p_id_planilla;
  FOR r IN SELECT id_trabajador FROM public.trabajadores
           WHERE id_empresa = pl.id_empresa AND fecha_ingreso <= v_fin AND (fecha_cese IS NULL OR fecha_cese >= pl.periodo)
           ORDER BY apellidos, nombres LOOP
    PERFORM app_private.calcular_detalle_planilla(p_id_planilla, r.id_trabajador);
    n := n + 1;
  END LOOP;
  IF n = 0 THEN RAISE EXCEPTION 'No hay trabajadores que laboraran en ese mes' USING ERRCODE = '22023'; END IF;
  UPDATE public.planillas p SET total_ingresos = s.i, total_descuentos = s.d, total_neto = s.n, total_aportes = s.a,
    parametros = (SELECT jsonb_object_agg(codigo, valor) FROM public.demo_parametros_legales_referencia
                  WHERE vigente_desde <= pl.periodo AND vigente_hasta > pl.periodo)
      || coalesce((SELECT jsonb_object_agg(codigo || ':' || alcance, valor) FROM public.parametros_laborales_versiones
                   WHERE estado = 'APROBADO' AND vigencia_desde <= pl.periodo AND (vigencia_hasta IS NULL OR vigencia_hasta > pl.periodo)), '{}')
  FROM (SELECT sum(total_ingresos) i, sum(total_descuentos) d, sum(neto_a_pagar) n, sum(aporte_empleador) a
        FROM public.detalle_planilla WHERE id_planilla = p_id_planilla) s
  WHERE p.id_planilla = p_id_planilla;
END;
$fn$;

CREATE OR REPLACE FUNCTION app_private.auditar_planilla(p_id_planilla uuid, p_accion text, p_actor uuid)
RETURNS void LANGUAGE sql SET search_path TO '' AS $fn$
  INSERT INTO app_private.auditoria_planillas (id_empresa, id_planilla, periodo, accion, ejecutado_por, detalle)
  SELECT id_empresa, id_planilla, periodo, p_accion, p_actor, jsonb_build_object(
    'ingresos', total_ingresos, 'descuentos', total_descuentos, 'neto', total_neto, 'aportes', total_aportes)
  FROM public.planillas WHERE id_planilla = p_id_planilla
$fn$;

CREATE OR REPLACE FUNCTION app_private.tomar_borrador(p_id_planilla uuid)
RETURNS void LANGUAGE plpgsql SET search_path TO '' AS $fn$
DECLARE pl public.planillas;
BEGIN
  SELECT * INTO pl FROM public.planillas WHERE id_planilla = p_id_planilla;
  PERFORM app_private.tomar_mes(pl.id_empresa, pl.periodo);
  SELECT * INTO pl FROM public.planillas WHERE id_planilla = p_id_planilla FOR UPDATE;
  IF pl.id_planilla IS NULL THEN RAISE EXCEPTION 'La planilla no existe' USING ERRCODE = 'P0002'; END IF;
  IF pl.estado <> 'BORRADOR' THEN
    RAISE EXCEPTION 'La planilla está aprobada y no se puede modificar' USING ERRCODE = '55000';
  END IF;
END;
$fn$;

-- HU029
CREATE OR REPLACE FUNCTION public.calcular_planilla(p_id_empresa uuid, p_periodo date)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $fn$
DECLARE v_actor uuid; v_id uuid;
BEGIN
  v_actor := app_private.exigir_rol(p_id_empresa, ARRAY['DUENO','CONTADOR'], 'Solo el dueño o el contador calculan la planilla');
  IF p_periodo IS NULL OR extract(day FROM p_periodo) <> 1 OR p_periodo > (current_date + interval '1 month')::date THEN
    RAISE EXCEPTION 'Elija un mes válido' USING ERRCODE = '22023';
  END IF;
  PERFORM app_private.tomar_mes(p_id_empresa, p_periodo);
  IF EXISTS (SELECT 1 FROM public.planillas WHERE id_empresa = p_id_empresa AND periodo = p_periodo) THEN
    RAISE EXCEPTION 'La planilla de ese mes ya existe. Ábrela para recalcularla' USING ERRCODE = '23505';
  END IF;
  INSERT INTO public.planillas (id_empresa, periodo, calculada_por) VALUES (p_id_empresa, p_periodo, v_actor)
  RETURNING id_planilla INTO v_id;
  PERFORM app_private.llenar_planilla(v_id);
  PERFORM app_private.auditar_planilla(v_id, 'CALCULAR', v_actor);
  RETURN v_id;
END;
$fn$;

-- HU031
CREATE OR REPLACE FUNCTION public.recalcular_planilla(p_id_planilla uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $fn$
DECLARE v_actor uuid;
BEGIN
  v_actor := app_private.exigir_rol((SELECT id_empresa FROM public.planillas WHERE id_planilla = p_id_planilla),
                                    ARRAY['DUENO','CONTADOR'], 'Solo el dueño o el contador calculan la planilla');
  PERFORM app_private.tomar_borrador(p_id_planilla);
  UPDATE public.planillas SET calculada_por = v_actor, fecha_calculo = clock_timestamp(), veces_calculada = veces_calculada + 1
  WHERE id_planilla = p_id_planilla;
  PERFORM app_private.llenar_planilla(p_id_planilla);
  PERFORM app_private.auditar_planilla(p_id_planilla, 'RECALCULAR', v_actor);
  RETURN true;
END;
$fn$;

-- HU032
CREATE OR REPLACE FUNCTION public.eliminar_planilla(p_id_planilla uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $fn$
DECLARE v_actor uuid;
BEGIN
  v_actor := app_private.exigir_rol((SELECT id_empresa FROM public.planillas WHERE id_planilla = p_id_planilla),
                                    ARRAY['DUENO'], 'Solo el dueño puede eliminar o aprobar la planilla');
  PERFORM app_private.tomar_borrador(p_id_planilla);
  PERFORM app_private.auditar_planilla(p_id_planilla, 'ELIMINAR', v_actor);
  DELETE FROM public.planillas WHERE id_planilla = p_id_planilla;
  RETURN true;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.planilla_desactualizada(p_id_planilla uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $fn$
  SELECT EXISTS (
    SELECT 1 FROM public.planillas p WHERE p.id_planilla = p_id_planilla AND p.estado = 'BORRADOR'
      AND public.mi_rol_en_empresa(p.id_empresa) IN ('DUENO','RRHH','CONTADOR')
      AND (EXISTS (SELECT 1 FROM public.novedades n WHERE n.id_empresa = p.id_empresa AND n.fecha_modificacion > p.fecha_calculo
                   AND n.periodo <= p.periodo AND n.periodo >= date_trunc('year', p.periodo)
                   AND (n.periodo = p.periodo OR n.tipo IN ('INGRESO_ANTERIOR','RETENCION_ANTERIOR')))
        OR EXISTS (SELECT 1 FROM app_private.auditoria_trabajadores a WHERE a.id_empresa = p.id_empresa AND a.fecha > p.fecha_calculo)))
$fn$;

-- HU033
CREATE OR REPLACE FUNCTION public.aprobar_planilla(p_id_planilla uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $fn$
DECLARE v_actor uuid;
BEGIN
  v_actor := app_private.exigir_rol((SELECT id_empresa FROM public.planillas WHERE id_planilla = p_id_planilla),
                                    ARRAY['DUENO'], 'Solo el dueño puede eliminar o aprobar la planilla');
  PERFORM app_private.tomar_borrador(p_id_planilla);
  IF public.planilla_desactualizada(p_id_planilla) THEN
    RAISE EXCEPTION 'Hay cambios posteriores al cálculo: recalcule antes de aprobar' USING ERRCODE = '55000';
  END IF;
  UPDATE public.planillas SET estado = 'APROBADA', aprobada_por = v_actor, fecha_aprobacion = clock_timestamp() WHERE id_planilla = p_id_planilla;
  PERFORM app_private.auditar_planilla(p_id_planilla, 'APROBAR', v_actor);
  RETURN true;
END;
$fn$;

REVOKE ALL ON FUNCTION public.calcular_planilla(uuid,date), public.recalcular_planilla(uuid), public.eliminar_planilla(uuid),
  public.planilla_desactualizada(uuid), public.aprobar_planilla(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.calcular_planilla(uuid,date), public.recalcular_planilla(uuid), public.eliminar_planilla(uuid),
  public.planilla_desactualizada(uuid), public.aprobar_planilla(uuid) TO authenticated;
COMMIT;
