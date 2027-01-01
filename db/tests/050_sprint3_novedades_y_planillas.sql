-- Prueba del Sprint 3 (HU025–HU033). Termina en ROLLBACK: no deja datos.
BEGIN;
CREATE TEMP TABLE resultado(id text, nombre text) ON COMMIT DROP;
GRANT ALL ON resultado TO authenticated;

CREATE FUNCTION pg_temp.como(p_correo text, p_aal text DEFAULT 'aal1') RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', jsonb_build_object('sub', current_setting('qa.'||p_correo), 'role','authenticated','aal',p_aal)::text, true)
$$;
CREATE FUNCTION pg_temp.rechaza(p_sql text, p_patron text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  BEGIN EXECUTE p_sql; EXCEPTION WHEN OTHERS THEN
    IF SQLERRM !~ p_patron THEN RAISE EXCEPTION 'Error distinto al esperado (%): %', p_patron, SQLERRM; END IF; RETURN;
  END;
  RAISE EXCEPTION 'Se esperaba un rechazo (%) en: %', p_patron, p_sql;
END $$;
CREATE FUNCTION pg_temp.igual(p_id text, p_nombre text, p_obtenido numeric, p_esperado numeric) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF p_obtenido IS DISTINCT FROM p_esperado THEN RAISE EXCEPTION '% %: se obtuvo % y se esperaba %', p_id, p_nombre, p_obtenido, p_esperado; END IF;
END $$;

-- Solo para esta prueba: RMV para la fecha de hoy si aún no está registrada (se revierte con el ROLLBACK).
INSERT INTO public.demo_parametros_legales_referencia(codigo,vigente_desde,vigente_hasta,valor,unidad,fuente_url,descripcion)
SELECT 'RMV','2027-01-01','2028-01-01',1230,'PEN','https://prueba.invalid/rmv','Solo prueba' WHERE public.rmv_vigente(current_date) IS NULL;

-- Datos: cuatro cuentas, la bodega, cuatro trabajadores y tasas de noviembre aprobadas solo dentro de esta prueba.
DO $$
DECLARE c text; v uuid; v_emp uuid; v_base text := '2060000000'; v_ruc text;
BEGIN
  FOREACH c IN ARRAY ARRAY['rosa','ana','pedro','luis','otro'] LOOP
    v := gen_random_uuid();
    INSERT INTO auth.users(id,email) VALUES (v, c||'.qa050@prueba.invalid');
    INSERT INTO public.usuarios(id_usuario,email) VALUES (v, c||'.qa050@prueba.invalid') ON CONFLICT DO NOTHING;
    PERFORM set_config('qa.'||c, v::text, true);
  END LOOP;
  PERFORM pg_temp.como('rosa');
  FOR i IN 0..9 LOOP EXIT WHEN public.ruc_es_valido(v_base||i); END LOOP;
  SELECT v_base||i INTO v_ruc FROM generate_series(0,9) i WHERE public.ruc_es_valido(v_base||i) LIMIT 1;
  v_emp := public.registrar_empresa(v_ruc, 'Bodega San Juan E.I.R.L.', 'PEQUENA', '2024-01-01');
  PERFORM set_config('qa.emp', v_emp::text, true);
  INSERT INTO public.empresa_usuarios(id_empresa,id_usuario,id_rol)
    SELECT v_emp, current_setting('qa.'||x.c)::uuid, r.id_rol
    FROM (VALUES ('ana','RRHH'),('pedro','CONTADOR'),('luis','REVISOR')) x(c,rol) JOIN public.roles r ON r.nombre = x.rol;
  PERFORM set_config('qa.t_luis', public.registrar_trabajador(v_emp,'DNI','41234567','Luis','Rojas','2025-03-01',false,'Vendedor',1230,'AFP','HABITAT','FLUJO')::text, true);
  PERFORM set_config('qa.t_jose', public.registrar_trabajador(v_emp,'DNI','42345678','José','Ramos','2023-05-01',true,'Almacenero',1230,'ONP')::text, true);
  PERFORM set_config('qa.t_carmen', public.registrar_trabajador(v_emp,'DNI','43456789','Carmen','Flores','2023-02-01',false,'Administradora',6000,'AFP','INTEGRA','MIXTA')::text, true);
  PERFORM set_config('qa.t_maria', public.registrar_trabajador(v_emp,'DNI','45678912','María','Quispe','2026-11-02',false,'Cajera',1300,'AFP','HABITAT','FLUJO')::text, true);
END $$;
INSERT INTO app_private.aprobadores_laborales(id_usuario) VALUES (current_setting('qa.rosa')::uuid);
SELECT pg_temp.como('rosa');
-- Las tasas ya aprobadas en la base real se respetan.
INSERT INTO public.parametros_laborales_versiones(codigo,alcance,valor,vigencia_desde,vigencia_hasta,estado,fuente_url)
SELECT 'ONP_TASA','GENERAL',13,'2026-11-01','2026-12-01','PENDIENTE','https://www.gob.pe/7944'
 WHERE NOT EXISTS (SELECT 1 FROM public.parametros_laborales_versiones WHERE codigo='ONP_TASA' AND vigencia_desde='2026-11-01');
UPDATE public.parametros_laborales_versiones SET estado='APROBADO', aprobado_por=current_setting('qa.rosa')::uuid, fecha_aprobacion=now()
 WHERE vigencia_desde='2026-11-01' AND estado='PENDIENTE';

DO $$
DECLARE
  emp uuid := current_setting('qa.emp')::uuid;
  luis uuid := current_setting('qa.t_luis')::uuid; jose uuid := current_setting('qa.t_jose')::uuid;
  carmen uuid := current_setting('qa.t_carmen')::uuid; maria uuid := current_setting('qa.t_maria')::uuid;
  n1 uuid; n2 uuid; pl uuid; v numeric;
BEGIN
  -- QA-01 quinta: casos resueltos de SUNAT (UIT 5350)
  PERFORM pg_temp.igual('QA-01','caso II', app_private.retencion_quinta(5,5350,56250,0,930), 71.75);
  PERFORM pg_temp.igual('QA-01','caso III', app_private.retencion_quinta(5,5350,70250,1000,930), 397.13);
  INSERT INTO resultado VALUES ('QA-01','Quinta categoría: casos II y III de SUNAT');

  PERFORM pg_temp.como('ana');
  n1 := public.registrar_novedad(luis,'2026-11-01','HORA_EXTRA_25',6,NULL);
  INSERT INTO resultado VALUES ('QA-02','RR. HH. registra horas extra');
  PERFORM pg_temp.rechaza(format('select public.registrar_novedad(%L,%L,%L,31,null)',luis,'2026-11-01','FALTA'),'superan los días');
  PERFORM pg_temp.rechaza(format('select public.registrar_novedad(%L,%L,%L,1,null)',maria,'2026-10-01','FALTA'),'no laboró');
  PERFORM pg_temp.rechaza(format('select public.registrar_novedad(%L,%L,%L,null,-5)',luis,'2026-11-01','BONO'),'no válido');
  INSERT INTO resultado VALUES ('QA-03','Rechaza datos que no corresponden');
  PERFORM public.modificar_novedad(n1,8,NULL);
  PERFORM pg_temp.igual('QA-05','modificada',(SELECT cantidad FROM public.novedades WHERE id_novedad=n1),8);
  PERFORM public.eliminar_novedad(n1);
  PERFORM pg_temp.igual('QA-05','anulada',(SELECT count(*) FROM public.novedades WHERE id_novedad=n1 AND estado='ANULADA'),1);
  INSERT INTO resultado VALUES ('QA-05','Modifica y elimina de forma lógica');
  PERFORM public.registrar_novedad(jose,'2026-11-01','BONO',NULL,100);
  PERFORM public.registrar_novedad(carmen,'2026-08-01','INGRESO_ANTERIOR',NULL,66000);
  PERFORM public.registrar_novedad(carmen,'2026-08-01','RETENCION_ANTERIOR',NULL,3146.64);
  PERFORM public.registrar_novedad(carmen,'2026-10-01','RETENCION_ANTERIOR',NULL,786.66);
  PERFORM pg_temp.rechaza(format('select public.calcular_planilla(%L,%L)',emp,'2026-11-01'),'Solo el dueño o el contador');

  PERFORM pg_temp.como('pedro');
  PERFORM pg_temp.rechaza(format('select public.calcular_planilla(%L,%L)',emp,'2026-10-01'),'no aprobad');
  PERFORM pg_temp.igual('QA-06','sin planillas',(SELECT count(*) FROM public.planillas WHERE id_empresa=emp),0);
  INSERT INTO resultado VALUES ('QA-06','Sin tasas aprobadas no se calcula');
  pl := public.calcular_planilla(emp,'2026-11-01');
  PERFORM pg_temp.igual('QA-07','neto Habitat',(SELECT neto_a_pagar FROM public.detalle_planilla WHERE id_planilla=pl AND id_trabajador=luis),1072.07);
  PERFORM pg_temp.igual('QA-07','EsSalud',(SELECT aporte_empleador FROM public.detalle_planilla WHERE id_planilla=pl AND id_trabajador=luis),110.70);
  INSERT INTO resultado VALUES ('QA-07','AFP Habitat: neto 1072.07 y EsSalud 110.70');
  PERFORM pg_temp.igual('QA-08','ingresos ONP',(SELECT total_ingresos FROM public.detalle_planilla WHERE id_planilla=pl AND id_trabajador=jose),1453);
  PERFORM pg_temp.igual('QA-08','neto ONP',(SELECT neto_a_pagar FROM public.detalle_planilla WHERE id_planilla=pl AND id_trabajador=jose),1264.11);
  INSERT INTO resultado VALUES ('QA-08','ONP 13 % y asignación familiar');
  PERFORM pg_temp.igual('QA-10','mes parcial',(SELECT total_ingresos FROM public.detalle_planilla WHERE id_planilla=pl AND id_trabajador=maria),1256.67);
  INSERT INTO resultado VALUES ('QA-10','Mes parcial');
  PERFORM pg_temp.igual('QA-11','quinta',(SELECT c.monto FROM public.detalle_planilla d JOIN public.detalle_concepto c USING(id_detalle)
    WHERE d.id_planilla=pl AND d.id_trabajador=carmen AND c.codigo_concepto='0605'),393.34);
  INSERT INTO resultado VALUES ('QA-11','Quinta con ingresos anteriores');
  PERFORM pg_temp.rechaza(format('select public.calcular_planilla(%L,%L)',emp,'2026-11-01'),'ya existe');
  PERFORM pg_temp.rechaza(format('select public.aprobar_planilla(%L)',pl),'Solo el dueño');

  PERFORM pg_temp.como('ana');
  PERFORM public.registrar_novedad(luis,'2026-11-01','FALTA',2,NULL);
  PERFORM pg_temp.como('rosa');
  PERFORM pg_temp.rechaza(format('select public.aprobar_planilla(%L)',pl),'recalcule antes');
  INSERT INTO resultado VALUES ('QA-14','No aprueba un borrador desactualizado');
  PERFORM public.recalcular_planilla(pl);
  PERFORM pg_temp.igual('QA-12','neto tras 2 faltas',(SELECT neto_a_pagar FROM public.detalle_planilla WHERE id_planilla=pl AND id_trabajador=luis),1000.59);
  INSERT INTO resultado VALUES ('QA-12','Recalcula con las faltas');
  PERFORM pg_temp.igual('QA-13','neto total',(SELECT total_neto FROM public.planillas WHERE id_planilla=pl),8284.47);
  PERFORM pg_temp.igual('QA-13','EsSalud total',(SELECT total_aportes FROM public.planillas WHERE id_planilla=pl),894.57);
  PERFORM pg_temp.igual('QA-13','cuadra con líneas',(SELECT sum(c.monto) FILTER (WHERE k.tipo='INGRESO') - sum(c.monto) FILTER (WHERE k.tipo IN ('APORTE_TRAB','DESCUENTO'))
    FROM public.detalle_planilla d JOIN public.detalle_concepto c USING(id_detalle) JOIN public.conceptos_planilla k USING(codigo_concepto) WHERE d.id_planilla=pl),8284.47);
  INSERT INTO resultado VALUES ('QA-13','Totales cuadran con las líneas');
  PERFORM public.aprobar_planilla(pl);
  PERFORM pg_temp.rechaza(format('select public.recalcular_planilla(%L)',pl),'aprobada');
  PERFORM pg_temp.rechaza(format('select public.eliminar_planilla(%L)',pl),'aprobada');
  PERFORM pg_temp.como('ana');
  PERFORM pg_temp.rechaza(format('select public.registrar_novedad(%L,%L,%L,1,null)',luis,'2026-11-01','FALTA'),'aprobada');
  PERFORM set_config('qa.pl', pl::text, true);
  INSERT INTO resultado VALUES ('QA-15','La planilla aprobada es inmutable por la aplicación');
END $$;

-- Inmutable también para el administrador de la base
DO $$ BEGIN
  PERFORM pg_temp.rechaza(format('update public.planillas set total_neto=0, total_ingresos=total_descuentos where id_planilla=%L', current_setting('qa.pl')),'no se puede modificar');
  PERFORM pg_temp.rechaza(format('delete from public.detalle_planilla where id_planilla=%L', current_setting('qa.pl')),'no se puede modificar');
END $$;

-- Aislamiento con RLS (como usuario autenticado)
SET LOCAL ROLE authenticated;
DO $$ DECLARE c text; BEGIN
  FOREACH c IN ARRAY ARRAY['luis','otro'] LOOP
    PERFORM pg_temp.como(c);
    PERFORM pg_temp.igual('QA-20','planillas ocultas a '||c,(SELECT count(*) FROM public.planillas),0);
    PERFORM pg_temp.igual('QA-20','novedades ocultas a '||c,(SELECT count(*) FROM public.novedades),0);
    PERFORM pg_temp.igual('QA-20','detalle oculto a '||c,(SELECT count(*) FROM public.detalle_planilla),0);
  END LOOP;
  PERFORM pg_temp.como('pedro');
  PERFORM pg_temp.igual('QA-20','contador ve la planilla',(SELECT count(*) FROM public.planillas),1);
  PERFORM pg_temp.rechaza('delete from public.planillas','permission denied|permiso denegado');
  INSERT INTO resultado VALUES ('QA-20','RLS por rol y sin escritura directa');
END $$;
RESET ROLE;
SELECT * FROM resultado ORDER BY id;
ROLLBACK;
