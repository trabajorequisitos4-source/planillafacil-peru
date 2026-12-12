-- PlanillaFácil Perú: prevalidación por trabajador de las diez áreas legales.
-- Esta función es un informe de brechas, NUNCA habilita planillas oficiales.

-- No se puede acreditar REMYPE con un simple campo editable del frontend.
ALTER TABLE public.demo_perfiles_regimen_laboral
  ADD CONSTRAINT perfiles_remype_sin_aprobacion CHECK (NOT remype_verificado);

CREATE OR REPLACE FUNCTION public.configurar_perfil_laboral_demo(
 p_id_trabajador uuid,p_regimen text,p_jornada_horas numeric,
 p_asignacion_acreditada boolean,p_remype_verificado boolean,
 p_observaciones text DEFAULT ''
) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_actor uuid:=(SELECT auth.uid());v_demo uuid;
BEGIN
 IF v_actor IS NULL OR p_id_trabajador IS NULL
 OR p_regimen NOT IN('GENERAL_728','MICRO_REMYPE','PEQUENA_REMYPE','PENDIENTE')
 OR p_regimen IS NULL OR p_jornada_horas IS NULL
 OR p_jornada_horas<=0 OR p_jornada_horas>12
 OR p_asignacion_acreditada IS NULL OR p_remype_verificado IS NULL
 OR p_observaciones IS NULL OR length(p_observaciones)>500 THEN
  RAISE EXCEPTION 'Perfil laboral inválido';
 END IF;
 IF p_remype_verificado THEN
  RAISE EXCEPTION 'REMYPE requiere comprobación externa y aprobación independiente';
 END IF;
 SELECT d.id_demo INTO v_demo FROM public.entornos_demo d
 WHERE d.id_usuario=v_actor AND d.fecha_inicio<=now()
  AND d.fecha_vencimiento>now() FOR UPDATE;
 IF v_demo IS NULL OR NOT EXISTS(
  SELECT 1 FROM public.demo_trabajadores t
  WHERE t.id_demo=v_demo AND t.id_trabajador=p_id_trabajador
 ) THEN
  RAISE EXCEPTION 'Trabajador o demo no disponible';
 END IF;
 INSERT INTO public.demo_perfiles_regimen_laboral
 (id_demo,id_trabajador,regimen,regimen_verificado,remype_verificado,
  jornada_horas,asignacion_familiar_acreditada,observaciones,actualizado_por)
 VALUES(v_demo,p_id_trabajador,p_regimen,false,false,
  p_jornada_horas,p_asignacion_acreditada,btrim(p_observaciones),v_actor)
 ON CONFLICT(id_demo,id_trabajador) DO UPDATE SET
  regimen=EXCLUDED.regimen,
  regimen_verificado=false,
  remype_verificado=false,
  jornada_horas=EXCLUDED.jornada_horas,
  asignacion_familiar_acreditada=EXCLUDED.asignacion_familiar_acreditada,
  observaciones=EXCLUDED.observaciones,
  actualizado_por=v_actor,actualizado_en=now();
 RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.configurar_perfil_laboral_demo(uuid,text,numeric,boolean,boolean,text)
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.configurar_perfil_laboral_demo(uuid,text,numeric,boolean,boolean,text)
 TO authenticated;

CREATE OR REPLACE FUNCTION public.brechas_motor_laboral_demo(
 p_periodo date,p_id_trabajador uuid DEFAULT NULL
)
RETURNS TABLE(
 id_trabajador uuid, trabajador text, sueldo_base numeric, regimen text,
 tema text, estado text, explicacion text, siguiente_paso text,
 listo_para_pago boolean
)
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE v_demo uuid;v_actor uuid:=(SELECT auth.uid());
BEGIN
 IF v_actor IS NULL OR p_periodo IS NULL OR extract(day FROM p_periodo)<>1 THEN
  RAISE EXCEPTION 'Sesión o periodo inválido';
 END IF;
 SELECT d.id_demo INTO v_demo FROM public.entornos_demo d
 WHERE d.id_usuario=v_actor AND d.fecha_inicio<=now()
  AND d.fecha_vencimiento>now();
 IF v_demo IS NULL THEN RAISE EXCEPTION 'Demo no disponible'; END IF;

 RETURN QUERY
 SELECT
  t.id_trabajador,
  (t.nombres||' '||t.apellidos)::text,
  t.sueldo,
  coalesce(p.regimen,'PENDIENTE')::text,
  x.tema::text,
  x.estado::text,
  x.explicacion::text,
  x.siguiente_paso::text,
  false
 FROM public.demo_trabajadores t
 LEFT JOIN public.demo_perfiles_regimen_laboral p
   ON p.id_demo=t.id_demo AND p.id_trabajador=t.id_trabajador
 CROSS JOIN LATERAL (
  VALUES
  ('REGIMEN', 'SIN_VALIDACION',
   'El régimen declarado no equivale a un contrato o inscripción REMYPE comprobada.',
   'Adjuntar contrato, acreditar tipo de empresa y fecha de inscripción REMYPE, y revisar derechos adquiridos.'),
  ('ESSALUD',
   CASE WHEN EXISTS(SELECT 1 FROM public.demo_parametros_legales_referencia z
      WHERE z.codigo='ESSALUD_TASA' AND z.vigente_desde<=p_periodo
      AND z.vigente_hasta>p_periodo) THEN 'SOLO_REFERENCIA' ELSE 'FALTAN_TASAS' END,
   'Una tasa disponible no identifica por sí sola la base afecta, el aseguramiento ni sus excepciones.',
   'Registrar la base de remuneraciones afectas verificada y el seguro que corresponde.'),
  ('RENTA_QUINTA','SIN_HISTORIAL',
   'Sin ingresos históricos, otros empleadores y retenciones previas no hay retención mensual comprobable.',
   'Conciliar ingresos acumulados y proyección con boletas y constancias de retención.'),
  ('ASIGNACION_FAMILIAR',
   CASE WHEN p.asignacion_familiar_acreditada IS TRUE THEN 'DECLARADO_NO_AUDITADO' ELSE 'FALTAN_DATOS' END,
   'El dato ingresado en una demo no acredita el derecho a asignación familiar.',
   'Revisar documentos familiares, fecha de vigencia y régimen laboral.'),
  ('HORAS_EXTRA_NOCTURNAS','FALTAN_MARCACIONES',
   'El valor hora depende de la jornada, turnos, horario nocturno y labores realmente efectuadas.',
   'Revisar jornadas, marcaciones aprobadas, horas por día y jornada nocturna.'),
  ('TARDANZAS_LICENCIAS','REQUIERE_REVISION',
   'No es válido descontar automáticamente por una incidencia o un día sin registro.',
   'Revisar cada evento, su sustento, aprobaciones y tratamiento de pago.'),
  ('CTS','SIN_BASE_COMPROBADA',
   'La CTS requiere periodos, días computables, componentes y régimen histórico.',
   'Revisar remuneración computable, semestres, pagos previos y transiciones REMYPE.'),
  ('GRATIFICACIONES','SIN_BASE_COMPROBADA',
   'Debe verificarse el periodo computable, remuneración, meses completos y bonificación aplicable.',
   'Revisar régimen y gratificaciones pagadas, suspensiones y bonificación extraordinaria.'),
  ('VACACIONES','SIN_RECORD_VALIDADO',
   'Los días proporcionales no equivalen al récord vacacional ni al saldo pagadero.',
   'Registrar vacaciones gozadas, pendientes, adelantadas y periodos de servicio.'),
  ('CESE','NO_CALCULABLE',
   'Sin una fecha y causal de cese acreditadas no es posible elaborar una liquidación.',
   'Revisar cese, indemnizaciones eventuales, pagos anteriores y beneficios truncos.')
 ) x(tema,estado,explicacion,siguiente_paso)
 WHERE t.id_demo=v_demo
   AND t.fecha_ingreso < (p_periodo+interval '1 month')::date
   AND (p_id_trabajador IS NULL OR t.id_trabajador=p_id_trabajador)
 ORDER BY t.apellidos,t.nombres,x.tema;
END;
$$;
REVOKE ALL ON FUNCTION public.brechas_motor_laboral_demo(date,uuid)
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.brechas_motor_laboral_demo(date,uuid)
 TO authenticated;
