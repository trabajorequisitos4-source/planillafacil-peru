-- Sprint 3 · RF008 Gestión de planillas: tablas, RLS e inmutabilidad (HU029–HU033). Reejecutable.
BEGIN;

CREATE TABLE IF NOT EXISTS public.conceptos_planilla (
  codigo_concepto varchar(4) PRIMARY KEY,
  descripcion varchar(100) NOT NULL,
  tipo varchar(12) NOT NULL CHECK (tipo IN ('INGRESO','DESCUENTO','APORTE_TRAB','APORTE_EMP')),
  afecto_pension boolean NOT NULL DEFAULT false,
  afecto_essalud boolean NOT NULL DEFAULT false,
  afecto_quinta boolean NOT NULL DEFAULT false,
  orden smallint NOT NULL
);
INSERT INTO public.conceptos_planilla VALUES
 ('0121','Remuneración o jornal básico','INGRESO',true,true,true,1),
 ('0201','Asignación familiar','INGRESO',true,true,true,2),
 ('0105','Horas extra al 25 %','INGRESO',true,true,true,3),
 ('0106','Horas extra al 35 %','INGRESO',true,true,true,4),
 ('0306','Bonificaciones regulares','INGRESO',true,true,true,5),
 ('0607','Sistema Nacional de Pensiones (ONP)','APORTE_TRAB',false,false,false,6),
 ('0608','SPP: aportación obligatoria (AFP)','APORTE_TRAB',false,false,false,7),
 ('0606','Prima de seguro AFP','APORTE_TRAB',false,false,false,8),
 ('0601','Comisión AFP porcentual','APORTE_TRAB',false,false,false,9),
 ('0605','Renta de quinta categoría: retención','APORTE_TRAB',false,false,false,10),
 ('0706','Otros descuentos','DESCUENTO',false,false,false,11),
 ('0804','EsSalud (seguro regular)','APORTE_EMP',false,false,false,12),
 ('SIS','SIS microempresa','APORTE_EMP',false,false,false,13)
ON CONFLICT (codigo_concepto) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.planillas (
  id_planilla uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  id_empresa uuid NOT NULL REFERENCES public.empresas(id_empresa),
  periodo date NOT NULL CHECK (extract(day FROM periodo) = 1),
  estado varchar(12) NOT NULL DEFAULT 'BORRADOR' CHECK (estado IN ('BORRADOR','APROBADA','PAGADA')),
  parametros jsonb NOT NULL DEFAULT '{}',
  total_ingresos numeric(12,2) NOT NULL DEFAULT 0,
  total_descuentos numeric(12,2) NOT NULL DEFAULT 0,
  total_neto numeric(12,2) NOT NULL DEFAULT 0,
  total_aportes numeric(12,2) NOT NULL DEFAULT 0,
  calculada_por uuid NOT NULL REFERENCES auth.users(id),
  fecha_calculo timestamptz NOT NULL DEFAULT clock_timestamp(),
  veces_calculada smallint NOT NULL DEFAULT 1,
  aprobada_por uuid REFERENCES auth.users(id),
  fecha_aprobacion timestamptz,
  UNIQUE (id_empresa, periodo),
  CHECK (total_neto = total_ingresos - total_descuentos),
  CHECK (estado = 'BORRADOR' OR (aprobada_por IS NOT NULL AND fecha_aprobacion IS NOT NULL))
);

CREATE TABLE IF NOT EXISTS public.detalle_planilla (
  id_detalle uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  id_planilla uuid NOT NULL REFERENCES public.planillas(id_planilla) ON DELETE CASCADE,
  id_trabajador uuid NOT NULL REFERENCES public.trabajadores(id_trabajador),
  id_historial uuid NOT NULL REFERENCES public.historial_laboral(id_historial),
  regimen_trabajador text NOT NULL,
  sueldo_basico numeric(10,2) NOT NULL,
  sistema_pension varchar(3) NOT NULL,
  codigo_afp varchar(10),
  tipo_comision varchar(5),
  dias_laborados smallint NOT NULL CHECK (dias_laborados BETWEEN 0 AND 30),
  total_ingresos numeric(10,2) NOT NULL CHECK (total_ingresos >= 0),
  total_descuentos numeric(10,2) NOT NULL CHECK (total_descuentos >= 0),
  neto_a_pagar numeric(10,2) NOT NULL CHECK (neto_a_pagar >= 0),
  aporte_empleador numeric(10,2) NOT NULL CHECK (aporte_empleador >= 0),
  sustento_quinta jsonb NOT NULL DEFAULT '{}',
  aviso varchar(200),
  UNIQUE (id_planilla, id_trabajador),
  CHECK (neto_a_pagar = total_ingresos - total_descuentos)
);

CREATE TABLE IF NOT EXISTS public.detalle_concepto (
  id_detalle uuid NOT NULL REFERENCES public.detalle_planilla(id_detalle) ON DELETE CASCADE,
  codigo_concepto varchar(4) NOT NULL REFERENCES public.conceptos_planilla(codigo_concepto),
  base_calculo numeric(12,2),
  tasa numeric(8,6),
  cantidad numeric(8,2),
  monto numeric(10,2) NOT NULL CHECK (monto > 0),
  PRIMARY KEY (id_detalle, codigo_concepto)
);

-- id_planilla no es FK: el evento se conserva aunque se elimine el borrador.
CREATE TABLE IF NOT EXISTS app_private.auditoria_planillas (
  id_evento uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  id_empresa uuid NOT NULL, id_planilla uuid NOT NULL, periodo date NOT NULL,
  accion text NOT NULL CHECK (accion IN ('CALCULAR','RECALCULAR','ELIMINAR','APROBAR')),
  ejecutado_por uuid NOT NULL REFERENCES auth.users(id),
  detalle jsonb NOT NULL,
  fecha timestamptz NOT NULL DEFAULT clock_timestamp()
);

ALTER TABLE public.conceptos_planilla ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.planillas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.detalle_planilla ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.detalle_concepto ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_private.auditoria_planillas ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.conceptos_planilla, public.planillas, public.detalle_planilla, public.detalle_concepto,
  app_private.auditoria_planillas FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.conceptos_planilla, public.planillas, public.detalle_planilla, public.detalle_concepto TO authenticated;

DROP POLICY IF EXISTS conceptos_lectura ON public.conceptos_planilla;
CREATE POLICY conceptos_lectura ON public.conceptos_planilla FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS planillas_lectura_por_rol ON public.planillas;
CREATE POLICY planillas_lectura_por_rol ON public.planillas FOR SELECT TO authenticated
  USING ((SELECT public.mi_rol_en_empresa(id_empresa)) IN ('DUENO','RRHH','CONTADOR'));
DROP POLICY IF EXISTS exigir_mfa_planillas ON public.planillas;
CREATE POLICY exigir_mfa_planillas ON public.planillas AS RESTRICTIVE FOR ALL TO authenticated USING ((SELECT public.sesion_cumple_mfa()));
DROP POLICY IF EXISTS detalle_lectura_por_planilla ON public.detalle_planilla;
CREATE POLICY detalle_lectura_por_planilla ON public.detalle_planilla FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.planillas p WHERE p.id_planilla = detalle_planilla.id_planilla));
DROP POLICY IF EXISTS lineas_lectura_por_detalle ON public.detalle_concepto;
CREATE POLICY lineas_lectura_por_detalle ON public.detalle_concepto FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.detalle_planilla d WHERE d.id_detalle = detalle_concepto.id_detalle));

-- Una planilla aprobada es inmutable, incluso para el administrador de la base.
-- El único cambio permitido es marcarla como PAGADA.
CREATE OR REPLACE FUNCTION app_private.bloquear_planilla_aprobada()
RETURNS trigger LANGUAGE plpgsql SET search_path TO '' AS $fn$
BEGIN
  IF OLD.estado = 'BORRADOR' THEN RETURN coalesce(NEW, OLD); END IF;
  IF TG_OP = 'UPDATE' AND OLD.estado = 'APROBADA' AND NEW.estado = 'PAGADA'
     AND to_jsonb(NEW) - 'estado' = to_jsonb(OLD) - 'estado' THEN RETURN NEW; END IF;
  RAISE EXCEPTION 'La planilla está aprobada y no se puede modificar' USING ERRCODE = '55000';
END;
$fn$;
DROP TRIGGER IF EXISTS planilla_inmutable ON public.planillas;
CREATE TRIGGER planilla_inmutable BEFORE UPDATE OR DELETE ON public.planillas
  FOR EACH ROW EXECUTE FUNCTION app_private.bloquear_planilla_aprobada();

CREATE OR REPLACE FUNCTION app_private.bloquear_detalle_aprobado()
RETURNS trigger LANGUAGE plpgsql SET search_path TO '' AS $fn$
DECLARE v_detalle uuid; v_planilla uuid; f jsonb := to_jsonb(coalesce(NEW, OLD));
BEGIN
  v_planilla := (f->>'id_planilla')::uuid;
  IF v_planilla IS NULL THEN
    SELECT id_planilla INTO v_planilla FROM public.detalle_planilla WHERE id_detalle = (f->>'id_detalle')::uuid;
  END IF;
  IF EXISTS (SELECT 1 FROM public.planillas WHERE id_planilla = v_planilla AND estado <> 'BORRADOR') THEN
    RAISE EXCEPTION 'La planilla está aprobada y no se puede modificar' USING ERRCODE = '55000';
  END IF;
  RETURN coalesce(NEW, OLD);
END;
$fn$;
DROP TRIGGER IF EXISTS detalle_inmutable ON public.detalle_planilla;
CREATE TRIGGER detalle_inmutable BEFORE INSERT OR UPDATE OR DELETE ON public.detalle_planilla
  FOR EACH ROW EXECUTE FUNCTION app_private.bloquear_detalle_aprobado();
DROP TRIGGER IF EXISTS lineas_inmutables ON public.detalle_concepto;
CREATE TRIGGER lineas_inmutables BEFORE INSERT OR UPDATE OR DELETE ON public.detalle_concepto
  FOR EACH ROW EXECUTE FUNCTION app_private.bloquear_detalle_aprobado();
COMMIT;
