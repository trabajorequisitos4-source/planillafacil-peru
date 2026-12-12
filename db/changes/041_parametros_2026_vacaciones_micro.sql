-- Referencias 2026 enero-septiembre. Octubre-diciembre conservan sus valores originales.
INSERT INTO public.demo_parametros_legales_referencia
(codigo,vigente_desde,vigente_hasta,valor,unidad,fuente_url,descripcion)
VALUES
('RMV','2026-01-01','2026-10-01',1130,'PEN',
 'https://www.gob.pe/institucion/mtpe/normas-legales/6335262-006-2024-tr',
 'RMV vigente en el tramo enero-setiembre 2026, anterior al cambio de octubre'),
('ESSALUD_TASA','2026-01-01','2026-10-01',0.09,'FRACCION',
 'https://orientacion.sunat.gob.pe/07-tasa-y-calculo-del-aporte-al-essalud',
 'Referencia general 9% con base afecta, empleador y excepciones por acreditar'),
('ASIGNACION_FAMILIAR_FRACCION','2026-01-01','2026-10-01',0.10,'FRACCION',
 'https://www.gob.pe/institucion/mtpe/normas-legales/3958837-003-2023-tr',
 'Porcentaje referencial condicionado a régimen y acreditación familiar'),
('HORA_EXTRA_1_2','2026-01-01','2026-10-01',0.25,'RECARGO',
 'https://www.gob.pe/institucion/sunafil/noticias/1100081-conoce-las-diferencias-entre-trabajo-forzoso-y-trabajo-en-sobretiempo',
 'Recargo mínimo para primeras dos horas extras por jornada'),
('HORA_EXTRA_3_MAS','2026-01-01','2026-10-01',0.35,'RECARGO',
 'https://www.gob.pe/institucion/sunafil/noticias/1100081-conoce-las-diferencias-entre-trabajo-forzoso-y-trabajo-en-sobretiempo',
 'Recargo mínimo desde la tercera hora extra por jornada');

-- MICRO_REMYPE tiene vacaciones referenciales de quince días anuales.
-- El cálculo de días NO depende de que CTS y gratificaciones puedan cuantificarse.
CREATE OR REPLACE FUNCTION public.simular_componentes_laborales_demo(p_trabajador uuid, p_periodo date, p_datos jsonb DEFAULT '{}'::jsonb)
 RETURNS TABLE(orden integer, componente text, monto_referencial numeric, unidad text, estado text, explicacion text, fuente_url text)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
DECLARE
 v_actor uuid:=(SELECT auth.uid());v_demo uuid;
 v_sueldo numeric;v_regimen text;v_jornada numeric;v_familia boolean;
 v_rmv numeric;v_uit numeric;v_tasa_salud numeric;v_familia_tasa numeric;
 v_extra1 numeric;v_extra3 numeric;
 v_asignacion numeric:=0;
 v_horas1 numeric:=0;v_horas3 numeric:=0;
 v_base_salud numeric;v_hora numeric;v_ingreso_anual numeric;
 v_base_impuesto numeric;v_impuesto numeric;
 v_meses integer:=0;v_grati_anterior numeric:=0;
 v_remuneracion_computable numeric;v_factor numeric;
 v_grati numeric;v_cts numeric;v_dias_vacaciones numeric;
 v_error_regimen text;
BEGIN
 IF v_actor IS NULL OR p_trabajador IS NULL OR p_periodo IS NULL
 OR extract(day FROM p_periodo)<>1 OR p_datos IS NULL
 OR jsonb_typeof(p_datos)<>'object' THEN
  RAISE EXCEPTION 'Solicitud de simulación inválida';
 END IF;
 IF p_datos ?| ARRAY['monto_retencion','descuento_automatico','liquidacion_oficial'] THEN
  RAISE EXCEPTION 'No se admiten retenciones ni pagos oficiales';
 END IF;
 IF (SELECT count(*) FROM jsonb_object_keys(p_datos))>6 THEN
  RAISE EXCEPTION 'Demasiados parámetros';
 END IF;
 IF EXISTS(SELECT 1 FROM jsonb_object_keys(p_datos) AS x(k)
 WHERE x.k NOT IN('horas_extra_25','horas_extra_35','ingreso_quinta_anual',
 'meses_completos','gratificacion_anterior','base_essalud')) THEN
  RAISE EXCEPTION 'Parámetro desconocido';
 END IF;

 SELECT d.id_demo INTO v_demo FROM public.entornos_demo d
 WHERE d.id_usuario=v_actor AND d.fecha_inicio<=now()
 AND d.fecha_vencimiento>now();
 IF v_demo IS NULL THEN RAISE EXCEPTION 'Demo no disponible'; END IF;
 SELECT t.sueldo INTO v_sueldo FROM public.demo_trabajadores t
 WHERE t.id_demo=v_demo AND t.id_trabajador=p_trabajador
 AND t.fecha_ingreso<(p_periodo+interval '1 month')::date;
 IF v_sueldo IS NULL THEN RAISE EXCEPTION 'Trabajador no disponible'; END IF;
 SELECT pf.regimen,pf.jornada_horas,pf.asignacion_familiar_acreditada
 INTO v_regimen,v_jornada,v_familia
 FROM public.demo_perfiles_regimen_laboral pf
 WHERE pf.id_demo=v_demo AND pf.id_trabajador=p_trabajador;
 v_error_regimen:=CASE WHEN v_regimen IS NULL OR v_regimen='PENDIENTE'
 THEN 'No hay régimen laboral sustentado; todos los resultados son ejemplos sin emisión.'
 ELSE 'Perfil no verificado por especialista; todos los resultados son ejemplos sin emisión.'
 END;

 SELECT valor INTO v_rmv FROM public.demo_parametros_legales_referencia
 WHERE codigo='RMV' AND vigente_desde<=p_periodo AND vigente_hasta>p_periodo;
 SELECT valor INTO v_uit FROM public.demo_parametros_legales_referencia
 WHERE codigo='UIT' AND vigente_desde<=p_periodo AND vigente_hasta>p_periodo;
 SELECT valor INTO v_tasa_salud FROM public.demo_parametros_legales_referencia
 WHERE codigo='ESSALUD_TASA' AND vigente_desde<=p_periodo AND vigente_hasta>p_periodo;
 SELECT valor INTO v_familia_tasa FROM public.demo_parametros_legales_referencia
 WHERE codigo='ASIGNACION_FAMILIAR_FRACCION' AND vigente_desde<=p_periodo AND vigente_hasta>p_periodo;
 SELECT valor INTO v_extra1 FROM public.demo_parametros_legales_referencia
 WHERE codigo='HORA_EXTRA_1_2' AND vigente_desde<=p_periodo AND vigente_hasta>p_periodo;
 SELECT valor INTO v_extra3 FROM public.demo_parametros_legales_referencia
 WHERE codigo='HORA_EXTRA_3_MAS' AND vigente_desde<=p_periodo AND vigente_hasta>p_periodo;

 -- Validación estricta de valores de escenarios, no confiar en entradas de navegador.
 IF EXISTS(
 SELECT 1 FROM jsonb_each_text(p_datos) AS v(k,x)
 WHERE (v.k IN('horas_extra_25','horas_extra_35','ingreso_quinta_anual','gratificacion_anterior','base_essalud')
 AND (v.x !~ '^\d{1,8}(\.\d{1,2})?$' OR v.x::numeric>1000000))
 OR (v.k='meses_completos' AND (v.x !~ '^[0-6]$'))
 ) THEN RAISE EXCEPTION 'Valor de escenario fuera de rango'; END IF;
 v_horas1:=coalesce((p_datos->>'horas_extra_25')::numeric,0);
 v_horas3:=coalesce((p_datos->>'horas_extra_35')::numeric,0);
 v_ingreso_anual:=(p_datos->>'ingreso_quinta_anual')::numeric;
 v_meses:=coalesce((p_datos->>'meses_completos')::integer,0);
 v_grati_anterior:=coalesce((p_datos->>'gratificacion_anterior')::numeric,0);
 v_base_salud:=(p_datos->>'base_essalud')::numeric;
 IF v_horas1>2 OR v_horas3>30 OR v_meses<0 OR v_meses>6 THEN
  RAISE EXCEPTION 'Horas o meses fuera de rango';
 END IF;

 IF v_rmv IS NULL OR v_uit IS NULL OR v_tasa_salud IS NULL OR
 v_familia_tasa IS NULL OR v_extra1 IS NULL OR v_extra3 IS NULL THEN
  RETURN QUERY SELECT 0,'PARAMETROS'::text,NULL::numeric,'PEN'::text,
  'BLOQUEADO'::text,
  'No existe conjunto completo de parámetros legales de referencia para el periodo.'::text,
  NULL::text;
  RETURN;
 END IF;

 RETURN QUERY SELECT 1,'REGIMEN_LABORAL'::text,NULL::numeric,'N/A'::text,
 'PENDIENTE'::text,v_error_regimen,
 'https://www.gob.pe/institucion/mtpe/pages/279-registro-de-la-micro-y-peque-a-empresa-remype'::text;

 v_asignacion:=CASE WHEN v_familia IS TRUE AND v_regimen='GENERAL_728'
 THEN round(v_rmv*v_familia_tasa,2) ELSE NULL END;

 -- EsSalud: el usuario debe ingresar la BASE AFECTA completa.
 -- El sueldo solo no siempre incluye asignación familiar u otros conceptos.
 RETURN QUERY SELECT 2,'ESSALUD_EMPLEADOR'::text,
 CASE WHEN v_regimen IN('GENERAL_728','PEQUENA_REMYPE') AND v_jornada>=4
 AND v_base_salud IS NOT NULL
 AND v_base_salud>=v_sueldo+coalesce(v_asignacion,0)
 THEN round(greatest(v_base_salud,v_rmv)*v_tasa_salud,2) ELSE NULL::numeric END,
 'PEN'::text,
 CASE WHEN v_regimen IN('GENERAL_728','PEQUENA_REMYPE') AND v_jornada>=4
 AND v_base_salud IS NOT NULL
 AND v_base_salud>=v_sueldo+coalesce(v_asignacion,0)
 THEN 'REFERENCIAL' ELSE 'REQUIERE_DATOS' END::text,
 ('Sólo coste ilustrativo del empleador (9%). Debes introducir la base afecta total incluyendo conceptos remunerativos conocidos. La falta de base o una base menor bloquea el importe; requiere seguro, jornada, mínimos y afectación verificados; '||v_error_regimen)::text,
 'https://orientacion.sunat.gob.pe/07-tasa-y-calculo-del-aporte-al-essalud'::text;

 -- Renta de quinta: impuesto ANUAL antes de retenciones, no mensual.
 IF v_ingreso_anual IS NOT NULL THEN
  v_base_impuesto:=greatest(v_ingreso_anual-7*v_uit,0);
  v_impuesto:=round(
    least(v_base_impuesto,5*v_uit)*0.08
    +least(greatest(v_base_impuesto-5*v_uit,0),15*v_uit)*0.14
    +least(greatest(v_base_impuesto-20*v_uit,0),15*v_uit)*0.17
    +least(greatest(v_base_impuesto-35*v_uit,0),10*v_uit)*0.20
    +greatest(v_base_impuesto-45*v_uit,0)*0.30,2);
 END IF;
 RETURN QUERY SELECT 3,'RENTA_QUINTA_ANUAL'::text,v_impuesto,
 'PEN_ANUAL'::text,
 CASE WHEN v_ingreso_anual IS NULL THEN 'REQUIERE_DATOS' ELSE 'REFERENCIAL' END::text,
 'Impuesto anual ilustrativo sobre ingreso anual ingresado por usuario, menos 7 UIT y escala progresiva. NO calcula retención mensual; faltan ingresos anteriores, proyecciones, gratificaciones y retenciones efectuadas.'::text,
 'https://personas.sunat.gob.pe/trabajador-dependiente/como-me-deben-hacer-retencion-impuesto'::text;

 RETURN QUERY SELECT 4,'ASIGNACION_FAMILIAR'::text,v_asignacion,
 'PEN_MES'::text,
 CASE WHEN v_asignacion IS NOT NULL THEN 'REFERENCIAL' ELSE 'REQUIERE_ACREDITACION' END::text,
 ('10% de RMV, exclusivamente ejemplo para régimen general y familiar acreditado. No se presume derecho por tener hijos; '||v_error_regimen)::text,
 'https://www.gob.pe/institucion/mtpe/normas-legales/3958837-003-2023-tr'::text;

 v_hora:=CASE WHEN v_jornada IS NOT NULL THEN v_sueldo/30/v_jornada ELSE NULL END;
 RETURN QUERY SELECT 5,'SOBRETIEMPO'::text,
 CASE WHEN v_hora IS NOT NULL
 THEN round(v_hora*(v_horas1*(1+v_extra1)+v_horas3*(1+v_extra3)),2)
 ELSE NULL END,
 'PEN_JORNADA'::text,
 CASE WHEN v_hora IS NULL THEN 'REQUIERE_JORNADA' ELSE 'REFERENCIAL' END::text,
 'Ejemplo de horas extras de UNA jornada: primeras 2 a 125% y restantes a 135%. Supone valor hora = sueldo/30/jornada; requiere confirmar día, consentimiento, horarios, repetición de jornadas y remuneración computable.'::text,
 'https://www.gob.pe/institucion/sunafil/noticias/1100081-conoce-las-diferencias-entre-trabajo-forzoso-y-trabajo-en-sobretiempo'::text;

 RETURN QUERY SELECT 6,'TRABAJO_NOCTURNO'::text,NULL::numeric,'PEN'::text,
 'REQUIERE_DATOS'::text,
 'No se aplica un 35% adicional a todas las horas: debe evaluarse el mínimo nocturno, la franja, la remuneración mensual y el tipo de jornada.'::text,
 'https://www.gob.pe/institucion/sunafil/noticias/1132031-sunafil-artistas-que-trabajen-en-horario-nocturno-deben-ganar-la-remuneracion-minima-mas-una-sobretasa-del-35'::text;

 RETURN QUERY SELECT 7,'TARDANZA_INASISTENCIA_LICENCIA'::text,NULL::numeric,'PEN'::text,
 'BLOQUEADO'::text,
 'Ninguna incidencia ni día sin registro genera un descuento automático. Requiere clasificación, sustento, aprobación y reglas de jornada.'::text,
 NULL::text;

 -- CTS sólo aproximación de factor; no calcular sin concepto verificado.
 v_factor:=CASE v_regimen WHEN 'GENERAL_728' THEN 1
 WHEN 'PEQUENA_REMYPE' THEN 0.5 ELSE NULL END;
 v_remuneracion_computable:=v_sueldo+
  coalesce(v_asignacion,0)+v_grati_anterior/6;
 IF v_factor IS NOT NULL AND v_meses>0 THEN
   v_cts:=round(v_remuneracion_computable*v_meses/12*v_factor,2);
   v_grati:=round((v_sueldo+coalesce(v_asignacion,0))*v_meses/6*
    CASE WHEN v_regimen='PEQUENA_REMYPE' THEN 0.5 ELSE 1 END,2);
 END IF;
 RETURN QUERY SELECT 8,'CTS_REFERENCIAL'::text,v_cts,'PEN_PERIODO'::text,
 CASE WHEN v_cts IS NULL THEN 'REQUIERE_DATOS' ELSE 'REFERENCIAL' END::text,
 ('Aproximación por meses completos e hipotética remuneración computable. MICRO REMYPE no se cuantifica sin verificar derechos adquiridos y fecha de inscripción. No considera fracciones de días, historia remunerativa ni transición REMYPE. '||v_error_regimen)::text,
 'https://www.gob.pe/72288-calcula-tus-beneficios-sociales'::text;
 RETURN QUERY SELECT 9,'GRATIFICACION_REFERENCIAL'::text,v_grati,'PEN_SEMESTRE'::text,
 CASE WHEN v_grati IS NULL THEN 'REQUIERE_DATOS' ELSE 'REFERENCIAL' END::text,
 ('Aproximación por meses completos del semestre; MICRO REMYPE se mantiene sin importe para evitar presumir cero beneficios. NO incluye bonificación extraordinaria EsSalud/EPS ni incidencias. '||v_error_regimen)::text,
 'https://www.gob.pe/institucion/sunafil/noticias/1413450-mas-de-9-000-denuncias-recibio-la-sunafil-por-falta-de-pago-de-la-gratificacion'::text;

 v_dias_vacaciones:=CASE WHEN v_regimen IN('GENERAL_728','MICRO_REMYPE','PEQUENA_REMYPE') AND v_meses>0
 THEN round((CASE WHEN v_regimen='GENERAL_728' THEN 30 ELSE 15 END)*v_meses/12.0,2)
 ELSE NULL END;
 RETURN QUERY SELECT 10,'VACACIONES_DIAS_PROPORCIONALES'::text,
 v_dias_vacaciones,'DIAS'::text,
 CASE WHEN v_dias_vacaciones IS NULL THEN 'REQUIERE_DATOS' ELSE 'REFERENCIAL' END::text,
 'Días teóricos por meses completos, NO es derecho vacacional adquirido ni monto pagadero; exige récord vacacional, jornada, días efectivamente trabajados y reglas especiales.'::text,
 'https://www.gob.pe/institucion/sunafil/noticias/889227'::text;

 RETURN QUERY SELECT 11,'LIQUIDACION_POR_CESE'::text,NULL::numeric,'PEN'::text,
 'BLOQUEADO'::text,
 'Para liquidar se requieren fecha y motivo de cese, régimen histórico, remuneraciones, CTS/gratificaciones abonadas, vacaciones gozadas, indemnización eventual y otros conceptos. No sumar estas proyecciones como liquidación.'::text,
 'https://www.gob.pe/72288-calcula-tus-beneficios-sociales'::text;
END;
$function$
;
