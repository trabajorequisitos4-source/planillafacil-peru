-- Prueba del Sprint 5 (HU050–HU058). Termina en ROLLBACK: no deja datos.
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
    INSERT INTO auth.users(id,email) VALUES (v, c||'.qa052@prueba.invalid');
    INSERT INTO public.usuarios(id_usuario,email) VALUES (v, c||'.qa052@prueba.invalid') ON CONFLICT DO NOTHING;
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
  pl uuid; b uuid; b2 uuid; x uuid; tk text; txt text; r jsonb;
BEGIN
  PERFORM pg_temp.como('ana');
  PERFORM public.registrar_novedad(luis,'2026-11-01','HORA_EXTRA_25',6.5,NULL);
  PERFORM public.guardar_datos_pago(luis,'BCP','191-123','578901LRRJA5','987654321','LUIS@correo.pe');
  PERFORM pg_temp.rechaza(format('select public.guardar_datos_pago(%L,%L,%L,%L,%L,%L)',luis,'','=1+1','','',''),'Revise la cuenta');
  PERFORM pg_temp.como('pedro');
  pl := public.calcular_planilla(emp,'2026-11-01');
  PERFORM pg_temp.rechaza(format('select public.emitir_boletas(%L)',pl),'debe estar aprobada');
  PERFORM pg_temp.rechaza(format('select public.generar_exportacion(%L,%L)',pl,'BANCO'),'debe estar aprobada');
  INSERT INTO resultado VALUES ('PF-050a','Sin planilla aprobada no hay boletas ni archivos');
  PERFORM pg_temp.como('rosa');
  PERFORM public.aprobar_planilla(pl);
  PERFORM pg_temp.como('luis');
  PERFORM pg_temp.rechaza(format('select public.emitir_boletas(%L)',pl),'Solo el dueño o el contador');
  PERFORM pg_temp.como('rosa');
  PERFORM pg_temp.igual('PF-050','boletas',public.emitir_boletas(pl),4);
  PERFORM pg_temp.igual('PF-050','huella',(SELECT count(*) FROM public.boletas WHERE id_empresa=emp AND hash_sha256=encode(sha256(convert_to(contenido::text,'UTF8')),'hex')),4);
  PERFORM pg_temp.rechaza(format('select public.emitir_boletas(%L)',pl),'ya están emitidas');
  INSERT INTO resultado VALUES ('PF-050','Emite una boleta por trabajador con huella SHA-256 y sin duplicar');
  SELECT id_boleta INTO b FROM public.boletas WHERE id_trabajador=luis;
  PERFORM pg_temp.igual('PF-051','búsqueda',(SELECT count(*) FROM public.boletas WHERE id_trabajador=luis AND periodo='2026-11-01'),1);
  INSERT INTO resultado VALUES ('PF-051','Busca por trabajador y periodo');

  PERFORM pg_temp.rechaza(format('select public.rectificar_boleta(%L,%L)',b,'x'),'motivo');
  b2 := public.rectificar_boleta(b,'Se corrige el cargo');
  PERFORM pg_temp.igual('PF-052','anterior anulada',(SELECT count(*) FROM public.boletas WHERE id_boleta=b AND estado='ANULADA'),1);
  PERFORM pg_temp.igual('PF-052','enlazada',(SELECT count(*) FROM public.boletas WHERE id_boleta=b2 AND rectifica_a=b),1);
  INSERT INTO resultado VALUES ('PF-052','Rectifica: anula la anterior y emite otra enlazada');

  tk := public.compartir_boleta(b2,'WHATSAPP');
  PERFORM pg_temp.igual('PF-054','documento errado',(public.abrir_boleta(tk,'00000000') IS NULL)::int,1);
  r := public.abrir_boleta(tk,'41234567');
  PERFORM pg_temp.igual('PF-054','abre',(r->'contenido'->>'neto' IS NOT NULL)::int,1);
  PERFORM pg_temp.igual('PF-054','acuse',(SELECT count(*) FROM public.boletas WHERE id_boleta=b2 AND fecha_acuse IS NOT NULL AND estado='ENVIADA'),1);
  PERFORM pg_temp.igual('PF-054','enlace falso',(public.abrir_boleta(repeat('a',64),'41234567') IS NULL)::int,1);
  INSERT INTO resultado VALUES ('PF-054','Enlace privado: pide el documento y registra el acuse');
  tk := public.compartir_boleta(b2,'EMAIL');
  FOR i IN 1..5 LOOP PERFORM public.abrir_boleta(tk,'00000000'); END LOOP;
  PERFORM pg_temp.igual('PF-054b','bloqueo',(public.abrir_boleta(tk,'41234567') IS NULL)::int,1);
  INSERT INTO resultado VALUES ('PF-054b','Cinco intentos fallidos bloquean el enlace');

  tk := public.compartir_boleta(b2,'EMAIL');
  PERFORM public.anular_boleta(b2,'Emitida por error');
  PERFORM pg_temp.igual('PF-053','enlace anulado',(public.abrir_boleta(tk,'41234567') IS NULL)::int,1);
  PERFORM pg_temp.rechaza(format('select public.compartir_boleta(%L,%L)',b2,'EMAIL'),'anulada');
  INSERT INTO resultado VALUES ('PF-053','Anula la boleta y su enlace deja de funcionar');

  x := public.generar_exportacion(pl,'PLAME_REM');
  SELECT contenido INTO txt FROM public.exportaciones WHERE id_exportacion=x AND nombre_archivo ~ '^0601202611[0-9]{11}\.rem$';
  PERFORM pg_temp.igual('PF-055','formato',(txt ~ '(^|\n)01\|41234567\|0121\|1230\.00\|1230\.00\|')::int,1);
  PERFORM pg_temp.igual('PF-055','sin ONP ni EsSalud',(txt ~ '\|(0607|0804)\|')::int,0);
  x := public.generar_exportacion(pl,'PLAME_JOR');
  SELECT contenido INTO txt FROM public.exportaciones WHERE id_exportacion=x;
  PERFORM pg_temp.igual('PF-055','jornada',(txt ~ '01\|41234567\|240\|0\|6\|30\|')::int,1);
  INSERT INTO resultado VALUES ('PF-055','Genera los archivos .rem y .jor de PLAME');
  x := public.generar_exportacion(pl,'AFPNET');
  SELECT contenido INTO txt FROM public.exportaciones WHERE id_exportacion=x AND filas=3;
  PERFORM pg_temp.igual('PF-056','columnas',array_length(string_to_array(split_part(txt,E'\r\n',1),';'),1),17);
  PERFORM pg_temp.igual('PF-056','cuspp',(txt ~ ';578901LRRJA5;0;41234567;Rojas;;Luis;S;N;N;;[0-9]+\.[0-9]{2};0\.00;0\.00;0\.00;N;HA')::int,1);
  x := public.generar_exportacion(pl,'BANCO');
  SELECT contenido INTO txt FROM public.exportaciones WHERE id_exportacion=x AND filas=4;
  PERFORM pg_temp.igual('PF-056','cuenta',(txt ~ '41234567;Rojas Luis;BCP;191-123;')::int,1);
  INSERT INTO resultado VALUES ('PF-056','Genera AFPnet (solo afiliados a AFP) y la planilla bancaria');
  PERFORM pg_temp.igual('PF-057','listado',(SELECT count(*) FROM public.exportaciones WHERE id_planilla=pl AND estado='VIGENTE'),4);
  INSERT INTO resultado VALUES ('PF-057','Lista las exportaciones');
  PERFORM public.eliminar_exportacion(x);
  PERFORM pg_temp.rechaza(format('select public.eliminar_exportacion(%L)',x),'ya fue eliminado');
  INSERT INTO resultado VALUES ('PF-058','Elimina de forma lógica una exportación');
  PERFORM pg_temp.como('otro');
  PERFORM pg_temp.rechaza(format('select public.generar_exportacion(%L,%L)',pl,'BANCO'),'Solo el dueño o el contador');
  INSERT INTO resultado VALUES ('PF-058a','Una cuenta ajena no genera archivos');
END $$;

SELECT id, nombre FROM resultado ORDER BY id;
ROLLBACK;
