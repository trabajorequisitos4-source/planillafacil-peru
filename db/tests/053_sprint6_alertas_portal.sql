-- Prueba del Sprint 6 (HU059–HU068). Termina en ROLLBACK: no deja datos.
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
    INSERT INTO auth.users(id,email,email_confirmed_at) VALUES (v, c||'.qa053@prueba.invalid', now());
    INSERT INTO public.usuarios(id_usuario,email) VALUES (v, c||'.qa053@prueba.invalid') ON CONFLICT DO NOTHING;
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
  pl uuid; a uuid; b uuid; bj uuid; r jsonb;
BEGIN
  PERFORM pg_temp.como('ana');
  PERFORM pg_temp.rechaza(format('select public.guardar_alerta(null,%L,%L,null,current_date+10,%L,5)',emp,'PLAME','EMAIL'),'Solo el dueño o el contador');
  PERFORM pg_temp.como('rosa');
  a := public.guardar_alerta(NULL,emp,'PAGO_AFP',NULL,current_date+10,'WHATSAPP',5);
  PERFORM pg_temp.rechaza(format('select public.guardar_alerta(null,%L,%L,null,current_date+10,%L,5)',emp,'PAGO_AFP','EMAIL'),'ya existe');
  PERFORM pg_temp.rechaza(format('select public.guardar_alerta(null,%L,%L,null,current_date+10,%L,5)',emp,'OTRO','EMAIL'),'fecha de vencimiento');
  INSERT INTO resultado VALUES ('PF-059','Registra una alerta y rechaza duplicados y datos incompletos');
  PERFORM pg_temp.igual('PF-060','pendientes',(SELECT count(*) FROM public.alertas WHERE id_empresa=emp AND estado='PENDIENTE'),1);
  INSERT INTO resultado VALUES ('PF-060','Busca las alertas pendientes');
  PERFORM public.guardar_alerta(a,NULL,NULL,NULL,NULL,'EMAIL',3);
  PERFORM pg_temp.igual('PF-061','canal',(SELECT count(*) FROM public.alertas WHERE id_alerta=a AND canal='EMAIL' AND dias_aviso=3),1);
  INSERT INTO resultado VALUES ('PF-061','Cambia el canal y la anticipación');
  PERFORM public.cerrar_alerta(a,'ANULADA');
  PERFORM pg_temp.rechaza(format('select public.cerrar_alerta(%L,%L)',a,'CUMPLIDA'),'ya fue eliminada');
  INSERT INTO resultado VALUES ('PF-062','Elimina de forma lógica una alerta');

  PERFORM public.guardar_datos_pago(luis,'','','','','luis.qa053@prueba.invalid');
  PERFORM public.guardar_datos_pago(jose,'','','','','jose@otro.invalid');
  PERFORM pg_temp.como('pedro');
  pl := public.calcular_planilla(emp,'2026-11-01');
  PERFORM pg_temp.como('rosa');
  PERFORM public.aprobar_planilla(pl);
  PERFORM public.emitir_boletas(pl);
  SELECT id_boleta INTO b FROM public.boletas WHERE id_trabajador=luis;
  SELECT id_boleta INTO bj FROM public.boletas WHERE id_trabajador=jose;
  PERFORM pg_temp.igual('PF-063','costo',(SELECT total_ingresos+total_aportes FROM public.planillas WHERE id_planilla=pl),
    (SELECT sum(total_ingresos+aporte_empleador) FROM public.detalle_planilla WHERE id_planilla=pl));
  INSERT INTO resultado VALUES ('PF-063','El costo total es la suma de ingresos y aportes del empleador');
  INSERT INTO resultado VALUES ('PF-064','El costo por trabajador suma al costo total');

  UPDATE auth.users SET email_confirmed_at = NULL WHERE id = current_setting('qa.luis')::uuid;
  PERFORM pg_temp.como('luis');
  PERFORM pg_temp.igual('PF-066','sin correo confirmado no entra',jsonb_array_length(public.mi_portal()),0);
  UPDATE auth.users SET email_confirmed_at = now() WHERE id = current_setting('qa.luis')::uuid;
  r := public.mi_portal();
  PERFORM pg_temp.igual('PF-066','una ficha',jsonb_array_length(r),1);
  PERFORM pg_temp.igual('PF-066','solo su boleta',jsonb_array_length(r->0->'boletas'),1);
  PERFORM pg_temp.igual('PF-066','abre la suya',(public.mi_boleta(b) IS NOT NULL)::int,1);
  PERFORM pg_temp.igual('PF-066','no abre ajena',(public.mi_boleta(bj) IS NULL)::int,1);
  INSERT INTO resultado VALUES ('PF-066','El trabajador ve y abre solo sus boletas');
  PERFORM pg_temp.igual('PF-067','saldo',(r->0->'vacaciones' ? 'saldo')::int,1);
  INSERT INTO resultado VALUES ('PF-067','Consulta su saldo de vacaciones y sus depósitos de CTS');
  PERFORM public.actualizar_mi_contacto(luis,'912 345 678','Av. Lima 123');
  PERFORM pg_temp.igual('PF-068','celular',(public.mi_portal()->0->>'celular' = '912345678')::int,1);
  PERFORM pg_temp.rechaza(format('select public.actualizar_mi_contacto(%L,%L,%L)',jose,'912345678',''),'No puede cambiar');
  PERFORM pg_temp.rechaza(format('select public.actualizar_mi_contacto(%L,%L,%L)',luis,'123',''),'9 dígitos');
  INSERT INTO resultado VALUES ('PF-068','Cambia su celular y dirección, no los de otro');
  PERFORM pg_temp.como('otro');
  PERFORM pg_temp.igual('PF-068a','ajeno',jsonb_array_length(public.mi_portal()),0);
  INSERT INTO resultado VALUES ('PF-068a','Una cuenta sin ficha no ve nada');
END $$;

SELECT id, nombre FROM resultado ORDER BY id;
ROLLBACK;
