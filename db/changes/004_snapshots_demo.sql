-- PlanillaFacil Peru v2: snapshots historicos y consulta demo.
-- No hace backfill de planillas anteriores.
ALTER TABLE public.demo_planilla_detalle
 ADD CONSTRAINT demo_detalle_id_demo_unico UNIQUE(id_detalle,id_demo);

CREATE TABLE IF NOT EXISTS public.demo_pension_snapshots (
  id_detalle uuid PRIMARY KEY,
  id_demo uuid NOT NULL,
  sistema_pension text NOT NULL CHECK (sistema_pension IN ('ONP','AFP')),
  afp text,
  tipo_comision text,
  aporte_fondo numeric(16,2) NOT NULL CHECK (aporte_fondo>=0),
  prima_seguro numeric(16,2) NOT NULL CHECK (prima_seguro>=0),
  comision_sueldo numeric(16,2) NOT NULL CHECK (comision_sueldo>=0),
  descuento_total numeric(16,2) NOT NULL CHECK (descuento_total>=0),
  neto_estimado numeric(16,2) NOT NULL,
  comision_anual_saldo_pct numeric(16,6),
  parametros_aplicados jsonb NOT NULL
    CHECK (jsonb_typeof(parametros_aplicados)='object'),
  creado_en timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT snapshot_detalle_propietario_fk
    FOREIGN KEY(id_detalle,id_demo)
    REFERENCES public.demo_planilla_detalle(id_detalle,id_demo) ON DELETE RESTRICT,
  CONSTRAINT snapshot_sistema_consistente CHECK (
    (sistema_pension='ONP' AND afp IS NULL AND tipo_comision IS NULL
      AND comision_anual_saldo_pct IS NULL)
    OR
    (sistema_pension='AFP' AND afp IN ('HABITAT','INTEGRA','PRIMA','PROFUTURO')
      AND tipo_comision IN ('FLUJO','SALDO')
      AND ((tipo_comision='FLUJO' AND comision_anual_saldo_pct IS NULL)
        OR (tipo_comision='SALDO' AND comision_anual_saldo_pct IS NOT NULL)))
  )
);
ALTER TABLE public.demo_pension_snapshots ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.demo_pension_snapshots FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.demo_pension_snapshots TO authenticated;
CREATE POLICY snapshot_lectura_demo_propietario
ON public.demo_pension_snapshots FOR SELECT TO authenticated
USING (EXISTS (
 SELECT 1 FROM public.entornos_demo d
 WHERE d.id_demo=demo_pension_snapshots.id_demo
 AND d.id_usuario=(SELECT auth.uid())
));

CREATE OR REPLACE FUNCTION app_private.bloquear_cambios_snapshot()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=''
AS $$
BEGIN
  RAISE EXCEPTION 'Snapshot pensionario historico inmutable';
END;
$$;
CREATE TRIGGER no_actualizar_borrar_snapshots
BEFORE UPDATE OR DELETE ON public.demo_pension_snapshots
FOR EACH ROW EXECUTE FUNCTION app_private.bloquear_cambios_snapshot();
REVOKE ALL ON FUNCTION app_private.bloquear_cambios_snapshot()
  FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.simular_pension_trabajador_demo(
 p_id_trabajador uuid,p_periodo date
)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=''
AS $$
DECLARE
  v_trabajador record;
  v_resultado jsonb;
BEGIN
  IF (SELECT auth.uid()) IS NULL OR p_periodo IS NULL THEN
    RAISE EXCEPTION 'Sesion o periodo invalido';
  END IF;
  SELECT t.id_trabajador,t.sueldo,t.sistema_pension,t.afp,t.tipo_comision
  INTO v_trabajador
  FROM public.demo_trabajadores t
  JOIN public.entornos_demo d ON d.id_demo=t.id_demo
  WHERE t.id_trabajador=p_id_trabajador
    AND d.id_usuario=(SELECT auth.uid())
    AND d.fecha_inicio<=now()
    AND d.fecha_vencimiento>now()
    AND t.fecha_ingreso < (date_trunc('month',p_periodo::timestamp)
                          + interval '1 month')::date;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Trabajador no autorizado, no elegible o prueba vencida';
  END IF;
  IF v_trabajador.sistema_pension='SIN_ASIGNAR' THEN
    RAISE EXCEPTION 'Asigne un sistema pensionario antes de simular';
  END IF;
  SELECT to_jsonb(c) INTO v_resultado
  FROM public.calcular_pension_periodo(
      v_trabajador.sueldo,p_periodo,v_trabajador.sistema_pension::text,
      v_trabajador.afp::text,v_trabajador.tipo_comision::text) c;
  RETURN jsonb_build_object(
    'id_trabajador',v_trabajador.id_trabajador,
    'periodo',date_trunc('month',p_periodo::timestamp)::date,
    'sistema_pension',v_trabajador.sistema_pension,
    'afp',v_trabajador.afp,'tipo_comision',v_trabajador.tipo_comision,
    'remuneracion',v_trabajador.sueldo,'calculo',v_resultado);
END;
$$;
REVOKE ALL ON FUNCTION public.simular_pension_trabajador_demo(uuid,date)
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.simular_pension_trabajador_demo(uuid,date)
 TO authenticated;
