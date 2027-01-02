-- Prueba del Sprint 4 (HU034–HU049). Termina en ROLLBACK: no deja datos.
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

-- Datos: dueño y RR. HH., una pequeña empresa y tres trabajadores.
DO $$
DECLARE c text; v uuid; v_emp uuid; v_ruc text;
BEGIN
  FOREACH c IN ARRAY ARRAY['rosa','ana'] LOOP
    v := gen_random_uuid();
    INSERT INTO auth.users(id,email) VALUES (v, c||'.qa051@prueba.invalid');
    INSERT INTO public.usuarios(id_usuario,email) VALUES (v, c||'.qa051@prueba.invalid') ON CONFLICT DO NOTHING;
    PERFORM set_config('qa.'||c, v::text, true);
  END LOOP;
  PERFORM pg_temp.como('rosa');
  SELECT '2060000005'||i INTO v_ruc FROM generate_series(0,9) i WHERE public.ruc_es_valido('2060000005'||i) LIMIT 1;
  v_emp := public.registrar_empresa(v_ruc, 'Bodega Beneficios E.I.R.L.', 'PEQUENA', '2024-01-01');
  PERFORM set_config('qa.emp', v_emp::text, true);
  INSERT INTO public.empresa_usuarios(id_empresa,id_usuario,id_rol)
    SELECT v_emp, current_setting('qa.ana')::uuid, id_rol FROM public.roles WHERE nombre='RRHH';
  PERFORM set_config('qa.t_maria', public.registrar_trabajador(v_emp,'DNI','45678912','María','Quispe','2025-03-01',false,'Cajera',1230,'ONP')::text, true);
  PERFORM set_config('qa.t_jose', public.registrar_trabajador(v_emp,'DNI','42345678','José','Ramos','2023-05-01',true,'Almacenero',1230,'ONP')::text, true);
  PERFORM set_config('qa.t_luis', public.registrar_trabajador(v_emp,'DNI','41234567','Luis','Rojas','2025-03-01',false,'Vendedor',1230,'ONP')::text, true);
END $$;
INSERT INTO app_private.aprobadores_laborales(id_usuario) VALUES (current_setting('qa.rosa')::uuid);
SELECT pg_temp.como('rosa');
INSERT INTO public.parametros_laborales_versiones(codigo,alcance,valor,vigencia_desde,vigencia_hasta,estado,fuente_url)
SELECT 'ONP_TASA','GENERAL',13,'2026-10-01','2026-11-01','PENDIENTE','https://www.gob.pe/7944'
 WHERE NOT EXISTS (SELECT 1 FROM public.parametros_laborales_versiones WHERE codigo='ONP_TASA' AND vigencia_desde<='2026-10-01' AND coalesce(vigencia_hasta,'infinity')>'2026-10-01' AND estado='APROBADO');
UPDATE public.parametros_laborales_versiones SET estado='APROBADO', aprobado_por=current_setting('qa.rosa')::uuid, fecha_aprobacion=now()
 WHERE codigo='ONP_TASA' AND vigencia_desde='2026-10-01' AND estado='PENDIENTE';

DO $$
DECLARE
  emp uuid := current_setting('qa.emp')::uuid;
  maria uuid := current_setting('qa.t_maria')::uuid; jose uuid := current_setting('qa.t_jose')::uuid; luis uuid := current_setting('qa.t_luis')::uuid;
  b uuid; v1 uuid; liq uuid;
BEGIN
  PERFORM pg_temp.como('ana');
  PERFORM pg_temp.rechaza(format('select public.calcular_beneficios(%L,%L,2026,1)',emp,'GRATIFICACION'),'Solo el dueño o el contador');
  INSERT INTO resultado VALUES ('PF-034a','RR. HH. no calcula beneficios');

  PERFORM pg_temp.como('rosa');
  PERFORM public.calcular_beneficios(emp,'GRATIFICACION',2026,1);
  PERFORM pg_temp.igual('PF-034','pequeña julio',(SELECT monto FROM public.beneficios WHERE id_trabajador=maria AND tipo='GRATIFICACION'),670.35);
  INSERT INTO resultado VALUES ('PF-034','Gratificación de pequeña empresa: 615 + 9 % = 670.35');
  PERFORM pg_temp.igual('PF-034b','general con hijos',(SELECT monto FROM public.beneficios WHERE id_trabajador=jose),
    round((1230 + round(app_private.parametro_mes('RMV','2026-06-01')*0.1,2))*1.09,2));
  INSERT INTO resultado VALUES ('PF-034b','Gratificación de régimen general con asignación familiar');
  PERFORM pg_temp.rechaza(format('select public.calcular_beneficios(%L,%L,2026,1)',emp,'GRATIFICACION'),'No hay trabajadores');
  INSERT INTO resultado VALUES ('PF-034c','No duplica el cálculo');
  PERFORM pg_temp.igual('PF-035','por periodo',(SELECT count(*) FROM public.beneficios WHERE id_empresa=emp AND periodo_desde='2026-01-01'),3);
  INSERT INTO resultado VALUES ('PF-035','Busca por periodo');

  SELECT id_beneficio INTO b FROM public.beneficios WHERE id_trabajador=maria AND tipo='GRATIFICACION';
  PERFORM public.modificar_beneficio(b,150,NULL,'Cinco meses');
  PERFORM pg_temp.igual('PF-036','días',(SELECT monto FROM public.beneficios WHERE id_beneficio=b),558.63);
  INSERT INTO resultado VALUES ('PF-036','Cambiar días computables recalcula el monto');
  PERFORM public.eliminar_beneficio(b);
  PERFORM pg_temp.igual('PF-037','anulada',(SELECT count(*) FROM public.beneficios WHERE id_beneficio=b AND estado='ANULADO'),1);
  INSERT INTO resultado VALUES ('PF-037','Elimina de forma lógica una gratificación no pagada');

  PERFORM public.calcular_beneficios(emp,'CTS',2026,1);
  PERFORM pg_temp.igual('PF-038','CTS pequeña',(SELECT monto FROM public.beneficios WHERE id_trabajador=maria AND tipo='CTS'),333.13);
  INSERT INTO resultado VALUES ('PF-038','CTS de pequeña empresa: 7.5 remuneraciones diarias');
  PERFORM pg_temp.igual('PF-039','por trabajador',(SELECT count(*) FROM public.beneficios WHERE id_trabajador=maria AND tipo='CTS'),1);
  INSERT INTO resultado VALUES ('PF-039','Busca por trabajador');
  SELECT id_beneficio INTO b FROM public.beneficios WHERE id_trabajador=maria AND tipo='CTS';
  PERFORM public.modificar_beneficio(b,NULL,'Caja Huancayo',NULL);
  PERFORM pg_temp.igual('PF-040','banco',(SELECT count(*) FROM public.beneficios WHERE id_beneficio=b AND banco='Caja Huancayo' AND monto=333.13),1);
  INSERT INTO resultado VALUES ('PF-040','Cambia el banco del depósito');
  PERFORM public.eliminar_beneficio(b);
  INSERT INTO resultado VALUES ('PF-041','Elimina un depósito no realizado');
  SELECT id_beneficio INTO b FROM public.beneficios WHERE id_trabajador=jose AND tipo='CTS';
  PERFORM public.pagar_beneficio(b,'2026-05-15');
  PERFORM pg_temp.rechaza(format('select public.eliminar_beneficio(%L)',b),'ya está pagado');
  PERFORM pg_temp.rechaza(format('select public.modificar_beneficio(%L,90,null,null)',b),'ya está pagado');
  INSERT INTO resultado VALUES ('PF-041b','Un depósito pagado no se modifica ni elimina');

  PERFORM pg_temp.como('ana');
  v1 := public.guardar_vacaciones(NULL,maria,current_date+4,15);
  INSERT INTO resultado VALUES ('PF-042','Registra 15 días de vacaciones');
  PERFORM pg_temp.igual('PF-043','gozados',(SELECT gozados FROM public.saldos_vacaciones(emp) WHERE id_trabajador=maria),15);
  INSERT INTO resultado VALUES ('PF-043','Consulta días gozados y saldo');
  PERFORM pg_temp.rechaza(format('select public.guardar_vacaciones(null,%L,%L,5)',maria,current_date+6),'Ya tiene vacaciones');
  PERFORM pg_temp.rechaza(format('select public.guardar_vacaciones(null,%L,%L,31)',maria,current_date+60),'entre 1 y 15');
  INSERT INTO resultado VALUES ('PF-043b','Rechaza cruces y exceso de días');
  PERFORM public.guardar_vacaciones(v1,NULL,current_date+11,15);
  PERFORM pg_temp.igual('PF-044','fecha',(SELECT count(*) FROM public.vacaciones WHERE id_vacacion=v1 AND fecha_inicio=current_date+11 AND fecha_fin=current_date+25),1);
  INSERT INTO resultado VALUES ('PF-044','Cambia la fecha de inicio');
  PERFORM public.eliminar_vacaciones(v1);
  PERFORM pg_temp.igual('PF-045','saldo',(SELECT gozados FROM public.saldos_vacaciones(emp) WHERE id_trabajador=maria),0);
  INSERT INTO resultado VALUES ('PF-045','Elimina vacaciones programadas');

  PERFORM pg_temp.como('rosa');
  PERFORM pg_temp.rechaza(format('select public.calcular_liquidacion(%L)',luis),'registre el cese');
  UPDATE public.trabajadores SET estado='BAJA', fecha_cese='2026-10-31', motivo_cese='RENUNCIA' WHERE id_trabajador=luis;
  liq := public.calcular_liquidacion(luis);
  PERFORM pg_temp.igual('PF-046','total',(SELECT monto FROM public.beneficios WHERE id_beneficio=liq),2741.88);
  INSERT INTO resultado VALUES ('PF-046','Liquidación: sueldo, vacaciones, gratificación y CTS truncas = 2741.88');
  PERFORM pg_temp.igual('PF-047','por trabajador',(SELECT count(*) FROM public.beneficios WHERE id_trabajador=luis AND tipo='LIQUIDACION'),1);
  INSERT INTO resultado VALUES ('PF-047','Busca la liquidación');
  PERFORM public.modificar_beneficio(liq,NULL,NULL,'Motivo corregido: mutuo acuerdo');
  PERFORM pg_temp.igual('PF-048','observación',(SELECT count(*) FROM public.beneficios WHERE id_beneficio=liq AND observacion LIKE 'Motivo%' AND monto=2741.88),1);
  INSERT INTO resultado VALUES ('PF-048','Modifica una liquidación no pagada');
  PERFORM public.eliminar_beneficio(liq);
  PERFORM pg_temp.igual('PF-049','anulada',(SELECT count(*) FROM public.beneficios WHERE id_beneficio=liq AND estado='ANULADO'),1);
  INSERT INTO resultado VALUES ('PF-049','Elimina una liquidación no pagada');
END $$;

SELECT id, nombre FROM resultado ORDER BY id;
ROLLBACK;
