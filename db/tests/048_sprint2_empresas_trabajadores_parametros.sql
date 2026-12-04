-- QA reversible · Sprint 2: empresas (HU013–HU016), trabajadores (HU017–HU020) y parámetros legales (HU021–HU024).
-- Crea sus propios datos ficticios y termina en ROLLBACK. Supone la RMV de S/ 1,230 vigente desde el 01/10/2026 (migración 033).
BEGIN;
INSERT INTO auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
SELECT u.id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', u.email, now(), '{}', '{}', now(), now()
FROM (VALUES
  ('00000000-0000-4000-a048-0000000000a1'::uuid, 'qa048.dueno@bodega.test'),
  ('00000000-0000-4000-a048-0000000000a2'::uuid, 'qa048.rrhh@bodega.test'),
  ('00000000-0000-4000-a048-0000000000a3'::uuid, 'qa048.contador@bodega.test'),
  ('00000000-0000-4000-a048-0000000000a4'::uuid, 'qa048.revisor@bodega.test'),
  ('00000000-0000-4000-a048-0000000000b1'::uuid, 'qa048.otro@ferreteria.test'),
  ('00000000-0000-4000-a048-0000000000c1'::uuid, 'qa048.normativo@planillafacil.test')) AS u(id, email);
INSERT INTO public.usuarios (id_usuario, email)
SELECT id, email FROM auth.users WHERE email LIKE 'qa048.%' ON CONFLICT (id_usuario) DO NOTHING;
INSERT INTO app_private.aprobadores_laborales (id_usuario) VALUES ('00000000-0000-4000-a048-0000000000c1');

SET LOCAL ROLE authenticated;
DO $qa$
DECLARE
  dueno uuid := '00000000-0000-4000-a048-0000000000a1';
  rrhh uuid := '00000000-0000-4000-a048-0000000000a2';
  contador uuid := '00000000-0000-4000-a048-0000000000a3';
  revisor uuid := '00000000-0000-4000-a048-0000000000a4';
  otro uuid := '00000000-0000-4000-a048-0000000000b1';
  normativo uuid := '00000000-0000-4000-a048-0000000000c1';
  emp uuid; emp_otro uuid; emp_borrar uuid; trab uuid; trab2 uuid;
  n integer; v text; s numeric;
  como_usuario text := 'request.jwt.claims';
BEGIN
  -- ===================== RF004 Empresas =====================
  PERFORM set_config(como_usuario, json_build_object('sub', dueno, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  -- QA-01 · HU013: registrar una microempresa con RUC válido; queda como DUENO
  emp := public.registrar_empresa('20604872112', '  bodega   san juan e.i.r.l. ', 'MICRO', '2025-03-15');
  SELECT razon_social INTO v FROM public.empresas WHERE id_empresa = emp AND public.mi_rol_en_empresa(emp) = 'DUENO';
  IF v IS DISTINCT FROM 'BODEGA SAN JUAN E.I.R.L.' THEN RAISE EXCEPTION 'QA_FAIL 01: %', v; END IF;
  RAISE NOTICE 'OK QA-01 HU013 registra la empresa y el usuario queda como DUENO';

  -- QA-02 · HU013: RUC inválido, RUC duplicado y REMYPE faltante
  BEGIN PERFORM public.registrar_empresa('20604872113', 'RUC MAL ESCRITO SAC', 'MICRO', '2025-01-01'); RAISE EXCEPTION 'QA_FAIL 02: aceptó dígito verificador malo';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN PERFORM public.registrar_empresa('20604872112', 'OTRA CON EL MISMO RUC', 'GENERAL', NULL); RAISE EXCEPTION 'QA_FAIL 02: aceptó RUC duplicado';
  EXCEPTION WHEN unique_violation THEN NULL; END;
  BEGIN PERFORM public.registrar_empresa('20604872121', 'SIN FECHA REMYPE SAC', 'PEQUENA', NULL); RAISE EXCEPTION 'QA_FAIL 02: aceptó pequeña empresa sin REMYPE';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  RAISE NOTICE 'OK QA-02 HU013 rechaza RUC inválido, RUC duplicado y REMYPE faltante';

  -- QA-03 · HU015: el dueño modifica la razón social y el régimen; queda auditado
  PERFORM public.modificar_empresa(emp, 'Bodega San Juan E.I.R.L.', 'PEQUENA', '2025-03-15');
  SELECT regimen_empresa INTO v FROM public.empresas WHERE id_empresa = emp;
  IF v <> 'PEQUENA' THEN RAISE EXCEPTION 'QA_FAIL 03: %', v; END IF;
  RAISE NOTICE 'OK QA-03 HU015 el dueño modifica la empresa';

  -- Colaboradores de la empresa (como lo haría la aceptación de invitaciones del Sprint 1)
  RESET ROLE;
  INSERT INTO public.empresa_usuarios (id_empresa, id_usuario, id_rol)
  SELECT emp, x.u, r.id_rol FROM (VALUES (rrhh, 'RRHH'), (contador, 'CONTADOR'), (revisor, 'REVISOR')) x(u, rol)
  JOIN public.roles r ON r.nombre = x.rol;
  SET LOCAL ROLE authenticated;

  -- ===================== RF005 Trabajadores =====================
  PERFORM set_config(como_usuario, json_build_object('sub', rrhh, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  -- QA-04 · HU017: RR. HH. registra un trabajador en AFP; régimen según REMYPE
  trab := public.registrar_trabajador(emp, 'DNI', '45678912', 'maría elena', 'quispe huamán', '2026-11-02', true,
                                      'Cajera', 1300, 'AFP', 'HABITAT', 'FLUJO');
  SELECT h.regimen_trabajador INTO v FROM public.historial_laboral h WHERE h.id_trabajador = trab;
  IF v <> 'PEQUENA_REMYPE' THEN RAISE EXCEPTION 'QA_FAIL 04: régimen %', v; END IF;
  RAISE NOTICE 'OK QA-04 HU017 RR. HH. registra un trabajador con régimen PEQUENA_REMYPE';

  -- QA-05 · HU017: quien ingresó antes del REMYPE conserva el régimen general
  trab2 := public.registrar_trabajador(emp, 'DNI', '41234567', 'José', 'Ramos Torres', '2024-06-01', false,
                                       'Almacenero', 1230, 'ONP');
  SELECT h.regimen_trabajador INTO v FROM public.historial_laboral h WHERE h.id_trabajador = trab2;
  IF v <> 'GENERAL_728' THEN RAISE EXCEPTION 'QA_FAIL 05: régimen %', v; END IF;
  RAISE NOTICE 'OK QA-05 HU017 ingreso anterior al REMYPE conserva GENERAL_728';

  -- QA-06 · HU017: documento duplicado, sueldo menor a la RMV y AFP sin datos
  BEGIN PERFORM public.registrar_trabajador(emp, 'DNI', '45678912', 'Otra', 'Persona', '2026-11-02', false, 'Cajera', 1300, 'ONP');
    RAISE EXCEPTION 'QA_FAIL 06: aceptó DNI duplicado';
  EXCEPTION WHEN unique_violation THEN NULL; END;
  BEGIN PERFORM public.registrar_trabajador(emp, 'DNI', '40000001', 'Sueldo', 'Bajo', '2026-11-02', false, 'Cajera', 1200, 'ONP');
    RAISE EXCEPTION 'QA_FAIL 06: aceptó sueldo menor a la RMV';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN PERFORM public.registrar_trabajador(emp, 'DNI', '40000002', 'Sin', 'Afp', '2026-11-02', false, 'Cajera', 1300, 'AFP');
    RAISE EXCEPTION 'QA_FAIL 06: aceptó AFP sin datos';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN PERFORM public.registrar_trabajador(emp, 'DNI', '1234', 'Dni', 'Corto', '2026-11-02', false, 'Cajera', 1300, 'ONP');
    RAISE EXCEPTION 'QA_FAIL 06: aceptó DNI de 4 dígitos';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  RAISE NOTICE 'OK QA-06 HU017 rechaza DNI duplicado o mal escrito, sueldo menor a la RMV y AFP incompleta';

  -- QA-07 · HU018: el CONTADOR busca por DNI y por nombre (solo lectura)
  PERFORM set_config(como_usuario, json_build_object('sub', contador, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  SELECT count(*) INTO n FROM public.trabajadores WHERE id_empresa = emp AND numero_documento = '41234567';
  IF n <> 1 THEN RAISE EXCEPTION 'QA_FAIL 07: por DNI %', n; END IF;
  SELECT count(*) INTO n FROM public.trabajadores WHERE id_empresa = emp AND (apellidos || ' ' || nombres) ILIKE '%quispe%';
  IF n <> 1 THEN RAISE EXCEPTION 'QA_FAIL 07: por nombre %', n; END IF;
  BEGIN PERFORM public.registrar_trabajador(emp, 'DNI', '40000003', 'No', 'Permitido', '2026-11-02', false, 'Cajera', 1300, 'ONP');
    RAISE EXCEPTION 'QA_FAIL 07: el contador registró';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  RAISE NOTICE 'OK QA-07 HU018 el contador busca por DNI y nombre, pero no registra';

  -- QA-08 · el REVISOR no ve trabajadores ni sueldos
  PERFORM set_config(como_usuario, json_build_object('sub', revisor, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  SELECT count(*) INTO n FROM public.trabajadores; IF n <> 0 THEN RAISE EXCEPTION 'QA_FAIL 08: revisor ve %', n; END IF;
  SELECT count(*) INTO n FROM public.historial_laboral; IF n <> 0 THEN RAISE EXCEPTION 'QA_FAIL 08: revisor ve sueldos'; END IF;
  RAISE NOTICE 'OK QA-08 el revisor no ve trabajadores ni sueldos';

  -- QA-09 · aislamiento: el dueño de otra empresa no ve ni modifica estos trabajadores
  PERFORM set_config(como_usuario, json_build_object('sub', otro, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  emp_otro := public.registrar_empresa('20604872139', 'FERRETERIA EL PERNO SAC', 'GENERAL', NULL);
  SELECT count(*) INTO n FROM public.trabajadores; IF n <> 0 THEN RAISE EXCEPTION 'QA_FAIL 09: ve %', n; END IF;
  BEGIN PERFORM public.modificar_condiciones_trabajador(trab, '2026-12-01', 'Cajera', 5000, 'ONP');
    RAISE EXCEPTION 'QA_FAIL 09: modificó un trabajador ajeno';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public.modificar_empresa(emp, 'TOMADA', 'GENERAL', NULL); RAISE EXCEPTION 'QA_FAIL 09: modificó empresa ajena';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  RAISE NOTICE 'OK QA-09 aislamiento entre empresas';

  -- QA-10 · HU019: el cambio de sueldo crea una versión nueva y conserva la anterior
  PERFORM set_config(como_usuario, json_build_object('sub', dueno, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  PERFORM public.modificar_condiciones_trabajador(trab, '2026-12-01', 'Cajera principal', 1450, 'AFP', 'HABITAT', 'FLUJO');
  SELECT count(*) INTO n FROM public.historial_laboral WHERE id_trabajador = trab; IF n <> 2 THEN RAISE EXCEPTION 'QA_FAIL 10: versiones %', n; END IF;
  SELECT sueldo_basico INTO s FROM public.historial_laboral WHERE id_trabajador = trab AND daterange(vigente_desde, vigente_hasta) @> date '2026-11-15';
  IF s <> 1300 THEN RAISE EXCEPTION 'QA_FAIL 10: noviembre quedó con %', s; END IF;
  SELECT sueldo_basico INTO s FROM public.historial_laboral WHERE id_trabajador = trab AND vigente_hasta IS NULL;
  IF s <> 1450 THEN RAISE EXCEPTION 'QA_FAIL 10: diciembre quedó con %', s; END IF;
  BEGIN PERFORM public.modificar_condiciones_trabajador(trab, '2026-11-01', 'Cajera', 1500, 'ONP');
    RAISE EXCEPTION 'QA_FAIL 10: aceptó un cambio con fecha anterior a la versión vigente';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  RAISE NOTICE 'OK QA-10 HU019 nueva versión desde 01/12; noviembre conserva S/ 1,300';

  -- QA-11 · HU020: dar de baja; queda en BAJA con su historial cerrado
  PERFORM public.dar_baja_trabajador(trab2, '2026-11-30', 'RENUNCIA');
  SELECT estado INTO v FROM public.trabajadores WHERE id_trabajador = trab2; IF v <> 'BAJA' THEN RAISE EXCEPTION 'QA_FAIL 11: %', v; END IF;
  SELECT count(*) INTO n FROM public.historial_laboral WHERE id_trabajador = trab2 AND vigente_hasta IS NULL; IF n <> 0 THEN RAISE EXCEPTION 'QA_FAIL 11: historial abierto'; END IF;
  BEGIN PERFORM public.dar_baja_trabajador(trab2, '2026-11-30', 'RENUNCIA'); RAISE EXCEPTION 'QA_FAIL 11: doble baja';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  RAISE NOTICE 'OK QA-11 HU020 baja con historial cerrado; no se repite';

  -- QA-12 · HU016: no se elimina una empresa con trabajadores o colaboradores; sí una vacía
  BEGIN PERFORM public.eliminar_empresa(emp, '20604872112'); RAISE EXCEPTION 'QA_FAIL 12: eliminó empresa con trabajadores';
  EXCEPTION WHEN foreign_key_violation THEN NULL; END;
  emp_borrar := public.registrar_empresa('20604872147', 'REGISTRADA POR ERROR SAC', 'GENERAL', NULL);
  BEGIN PERFORM public.eliminar_empresa(emp_borrar, '20604872112'); RAISE EXCEPTION 'QA_FAIL 12: eliminó sin el RUC correcto';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  PERFORM public.eliminar_empresa(emp_borrar, '20604872147');
  SELECT count(*) INTO n FROM public.empresas WHERE id_empresa = emp_borrar; IF n <> 0 THEN RAISE EXCEPTION 'QA_FAIL 12: no se eliminó'; END IF;
  RAISE NOTICE 'OK QA-12 HU016 elimina solo empresas sin trabajadores, con el RUC como confirmación';

  -- ===================== RF006 Parámetros legales =====================
  -- QA-13 · un dueño no es administrador normativo
  BEGIN PERFORM public.registrar_parametro_legal('UIT', '2027-01-01', '2028-01-01', 5600, 'PEN', 'https://www.gob.pe/uit', 'UIT 2027 de prueba');
    RAISE EXCEPTION 'QA_FAIL 13: un dueño registró un parámetro';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  RAISE NOTICE 'OK QA-13 HU021 solo el administrador normativo escribe parámetros';

  PERFORM set_config(como_usuario, json_build_object('sub', normativo, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  -- QA-14 · HU021: registrar la UIT 2027 con su norma
  PERFORM public.registrar_parametro_legal('UIT', '2027-01-01', '2028-01-01', 5600, 'PEN', 'https://www.gob.pe/institucion/mef/normas-legales/uit-2027', 'UIT para el año 2027 (dato de prueba)');
  BEGIN PERFORM public.registrar_parametro_legal('UIT', '2026-06-01', '2027-06-01', 5550, 'PEN', 'https://www.gob.pe/x', 'Se superpone con la UIT 2026');
    RAISE EXCEPTION 'QA_FAIL 14: aceptó vigencias superpuestas';
  EXCEPTION WHEN exclusion_violation THEN NULL; END;
  RAISE NOTICE 'OK QA-14 HU021 registra la UIT 2027 y rechaza vigencias superpuestas';

  -- QA-15 · HU022: buscar el valor vigente en una fecha
  SELECT valor INTO s FROM public.demo_parametros_legales_referencia WHERE codigo = 'RMV' AND vigente_desde <= date '2026-10-15' AND vigente_hasta > date '2026-10-15';
  IF s <> 1230 THEN RAISE EXCEPTION 'QA_FAIL 15: RMV %', s; END IF;
  SELECT valor INTO s FROM public.demo_parametros_legales_referencia WHERE codigo = 'RMV' AND vigente_desde <= date '2026-09-15' AND vigente_hasta > date '2026-09-15';
  IF s <> 1130 THEN RAISE EXCEPTION 'QA_FAIL 15: RMV setiembre %', s; END IF;
  RAISE NOTICE 'OK QA-15 HU022 al 15/10/2026 la RMV es S/ 1,230; al 15/09/2026, S/ 1,130';

  -- QA-16 · HU023: un parámetro vigente no cambia de valor; uno futuro sí
  BEGIN PERFORM public.modificar_parametro_legal('RMV', '2026-10-01', 1300, '2027-01-01', 'https://www.elperuano.pe/rmv', 'Cambio no permitido');
    RAISE EXCEPTION 'QA_FAIL 16: cambió el valor de una RMV vigente';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  PERFORM public.modificar_parametro_legal('UIT', '2027-01-01', 5650, '2028-01-01', 'https://www.gob.pe/institucion/mef/normas-legales/uit-2027-ds', 'UIT 2027 corregida (dato de prueba)');
  SELECT valor INTO s FROM public.demo_parametros_legales_referencia WHERE codigo = 'UIT' AND vigente_desde = '2027-01-01';
  IF s <> 5650 THEN RAISE EXCEPTION 'QA_FAIL 16: %', s; END IF;
  RAISE NOTICE 'OK QA-16 HU023 protege el valor vigente y corrige el futuro';

  -- QA-17 · HU024: eliminar solo lo que aún no entra en vigencia; queda auditado
  BEGIN PERFORM public.eliminar_parametro_legal('RMV', '2026-10-01', 'Intento de borrar la vigente');
    RAISE EXCEPTION 'QA_FAIL 17: eliminó una RMV vigente';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  PERFORM public.eliminar_parametro_legal('UIT', '2027-01-01', 'Registrada por error en la prueba');
  SELECT count(*) INTO n FROM public.demo_parametros_legales_referencia WHERE codigo = 'UIT' AND vigente_desde = '2027-01-01';
  IF n <> 0 THEN RAISE EXCEPTION 'QA_FAIL 17: no se eliminó'; END IF;
  RAISE NOTICE 'OK QA-17 HU024 elimina solo parámetros futuros';
END $qa$;

-- QA-18 · auditoría completa (como administrador de la base)
RESET ROLE;
DO $qa$
DECLARE n integer;
BEGIN
  SELECT count(*) INTO n FROM app_private.auditoria_empresas WHERE ruc IN ('20604872112', '20604872139', '20604872147');
  IF n <> 5 THEN RAISE EXCEPTION 'QA_FAIL 18: auditoría de empresas %', n; END IF;   -- 3 REGISTRAR + 1 MODIFICAR + 1 ELIMINAR
  SELECT count(*) INTO n FROM app_private.auditoria_trabajadores WHERE id_trabajador IN (SELECT id_trabajador FROM public.trabajadores WHERE numero_documento IN ('45678912', '41234567'));
  IF n <> 4 THEN RAISE EXCEPTION 'QA_FAIL 18: auditoría de trabajadores %', n; END IF; -- 2 REGISTRAR + 1 MODIFICAR + 1 DAR_BAJA
  SELECT count(*) INTO n FROM app_private.auditoria_parametros_legales WHERE codigo = 'UIT' AND vigente_desde = '2027-01-01';
  IF n <> 3 THEN RAISE EXCEPTION 'QA_FAIL 18: auditoría de parámetros %', n; END IF;
  RAISE NOTICE 'OK QA-18 auditoría de empresas, trabajadores y parámetros';
END $qa$;

-- QA-19 · anon no ejecuta ninguna función del Sprint 2
SET LOCAL ROLE anon;
DO $qa$
BEGIN
  IF has_function_privilege('anon', 'public.registrar_empresa(text,text,text,date)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.registrar_trabajador(uuid,text,text,text,text,date,boolean,text,numeric,text,text,text)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.registrar_parametro_legal(text,date,date,numeric,text,text,text)', 'EXECUTE')
     OR has_table_privilege('anon', 'public.trabajadores', 'SELECT') THEN
    RAISE EXCEPTION 'QA_FAIL 19: anon tiene acceso';
  END IF;
  RAISE NOTICE 'OK QA-19 anon sin acceso a funciones ni tablas del Sprint 2';
END $qa$;
ROLLBACK;
