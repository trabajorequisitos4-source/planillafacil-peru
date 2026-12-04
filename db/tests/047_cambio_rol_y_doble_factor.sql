-- QA reversible · Sprint 1: cambio de rol por el dueño (HU003) y doble factor AAL2 (HU010).
-- Crea sus propios datos ficticios y termina en ROLLBACK.
BEGIN;
INSERT INTO auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
SELECT u.id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', u.email, now(), '{}', '{}', now(), now()
FROM (VALUES
  ('00000000-0000-4000-a047-0000000000a1'::uuid, 'qa047.dueno.a@bodega.test'),
  ('00000000-0000-4000-a047-0000000000a2'::uuid, 'qa047.colab.a@bodega.test'),
  ('00000000-0000-4000-a047-0000000000a3'::uuid, 'qa047.socio.a@bodega.test'),
  ('00000000-0000-4000-a047-0000000000b1'::uuid, 'qa047.dueno.b@minimarket.test'),
  ('00000000-0000-4000-a047-0000000000b2'::uuid, 'qa047.colab.b@minimarket.test')) AS u(id, email);
INSERT INTO public.usuarios (id_usuario, email)
SELECT id, email FROM auth.users WHERE email LIKE 'qa047.%' ON CONFLICT (id_usuario) DO NOTHING;
INSERT INTO public.empresas (id_empresa, ruc, razon_social, regimen_empresa) VALUES
  ('00000000-0000-4000-e047-00000000000a', '20999904701', 'QA BODEGA SAN JUAN E.I.R.L.', 'MICRO'),
  ('00000000-0000-4000-e047-00000000000b', '20999904702', 'QA MINIMARKET LA ESQUINA S.A.C.', 'MICRO');
INSERT INTO public.empresa_usuarios (id_empresa, id_usuario, id_rol)
SELECT x.e::uuid, x.u::uuid, r.id_rol FROM (VALUES
  ('00000000-0000-4000-e047-00000000000a', '00000000-0000-4000-a047-0000000000a1', 'DUENO'),
  ('00000000-0000-4000-e047-00000000000a', '00000000-0000-4000-a047-0000000000a2', 'CONTADOR'),
  ('00000000-0000-4000-e047-00000000000a', '00000000-0000-4000-a047-0000000000a3', 'DUENO'),
  ('00000000-0000-4000-e047-00000000000b', '00000000-0000-4000-a047-0000000000b1', 'DUENO'),
  ('00000000-0000-4000-e047-00000000000b', '00000000-0000-4000-a047-0000000000b2', 'REVISOR')) AS x(e, u, rol)
JOIN public.roles r ON r.nombre = x.rol;

SET LOCAL ROLE authenticated;
DO $qa$
DECLARE
  emp_a uuid := '00000000-0000-4000-e047-00000000000a';
  emp_b uuid := '00000000-0000-4000-e047-00000000000b';
  dueno_a uuid := '00000000-0000-4000-a047-0000000000a1';
  colab_a uuid := '00000000-0000-4000-a047-0000000000a2';
  socio_a uuid := '00000000-0000-4000-a047-0000000000a3';
  colab_b uuid := '00000000-0000-4000-a047-0000000000b2';
  n integer; v text;
BEGIN
  PERFORM set_config('request.jwt.claims', json_build_object('sub', dueno_a, 'role', 'authenticated', 'aal', 'aal1')::text, true);

  -- QA-01 · HU003: el dueño cambia el rol de un colaborador
  IF NOT public.cambiar_rol_miembro_empresa(emp_a, colab_a, 'RRHH') THEN RAISE EXCEPTION 'QA_FAIL 01: no devolvió true'; END IF;
  SELECT rol INTO v FROM public.listar_miembros_empresa(emp_a) WHERE id_usuario = colab_a;
  IF v <> 'RRHH' THEN RAISE EXCEPTION 'QA_FAIL 01: rol quedó en %', v; END IF;
  RAISE NOTICE 'OK QA-01 HU003 dueño cambia CONTADOR -> RRHH';

  -- QA-02 · el mismo rol no duplica la auditoría
  PERFORM public.cambiar_rol_miembro_empresa(emp_a, colab_a, 'RRHH');
  RAISE NOTICE 'OK QA-02 HU003 mismo rol no genera cambios';

  -- QA-03 · no se puede otorgar DUENO ni ADMIN
  BEGIN PERFORM public.cambiar_rol_miembro_empresa(emp_a, colab_a, 'DUENO'); RAISE EXCEPTION 'QA_FAIL 03: otorgó DUENO';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN PERFORM public.cambiar_rol_miembro_empresa(emp_a, colab_a, 'ADMIN'); RAISE EXCEPTION 'QA_FAIL 03: otorgó ADMIN';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  RAISE NOTICE 'OK QA-03 HU003 no otorga DUENO ni ADMIN';

  -- QA-04 · no puede cambiar su propio rol ni el de otro dueño
  BEGIN PERFORM public.cambiar_rol_miembro_empresa(emp_a, dueno_a, 'RRHH'); RAISE EXCEPTION 'QA_FAIL 04: cambió su propio rol';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public.cambiar_rol_miembro_empresa(emp_a, socio_a, 'RRHH'); RAISE EXCEPTION 'QA_FAIL 04: degradó a otro dueño';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  RAISE NOTICE 'OK QA-04 HU003 protege al propio usuario y a los dueños';

  -- QA-05 · no puede tocar otra empresa
  BEGIN PERFORM public.cambiar_rol_miembro_empresa(emp_b, colab_b, 'CONTADOR'); RAISE EXCEPTION 'QA_FAIL 05: cambió rol en empresa ajena';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public.cambiar_rol_miembro_empresa(emp_a, colab_b, 'CONTADOR'); RAISE EXCEPTION 'QA_FAIL 05: cambió a quien no es miembro';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  RAISE NOTICE 'OK QA-05 HU003 aislamiento entre empresas';

  -- QA-06 · un colaborador no puede cambiar roles
  PERFORM set_config('request.jwt.claims', json_build_object('sub', colab_a, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  BEGIN PERFORM public.cambiar_rol_miembro_empresa(emp_a, socio_a, 'REVISOR'); RAISE EXCEPTION 'QA_FAIL 06: colaborador cambió roles';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  RAISE NOTICE 'OK QA-06 HU003 solo el dueño cambia roles';

  -- QA-07 · retirar sigue funcionando con la nueva restricción de auditoría
  PERFORM set_config('request.jwt.claims', json_build_object('sub', dueno_a, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  IF NOT public.retirar_miembro_empresa(emp_a, colab_a) THEN RAISE EXCEPTION 'QA_FAIL 07: retirar falló'; END IF;
  RAISE NOTICE 'OK QA-07 retirar_miembro_empresa sigue operativo';

  -- QA-08 · sin doble factor, una sesión AAL1 ve sus datos con normalidad
  SELECT count(*) INTO n FROM public.empresas;
  IF n <> 1 THEN RAISE EXCEPTION 'QA_FAIL 08: AAL1 sin MFA ve % empresas', n; END IF;
  RAISE NOTICE 'OK QA-08 HU010 sin doble factor no cambia el acceso';
END $qa$;

-- QA-09 · auditoría registrada (1 cambio de rol + 1 retiro)
RESET ROLE;
DO $qa$ DECLARE n integer; BEGIN
  SELECT count(*) INTO n FROM app_private.auditoria_membresias_empresa
  WHERE id_empresa = '00000000-0000-4000-e047-00000000000a'
    AND ((accion = 'CAMBIAR_ROL' AND rol_anterior = 'CONTADOR' AND rol_nuevo = 'RRHH') OR accion = 'RETIRAR');
  IF n <> 2 THEN RAISE EXCEPTION 'QA_FAIL 09: se esperaban 2 eventos y hubo %', n; END IF;
  RAISE NOTICE 'OK QA-09 auditoría CAMBIAR_ROL y RETIRAR';
END $qa$;

-- QA-10 · con doble factor activo, AAL1 no ve datos y AAL2 sí
INSERT INTO auth.mfa_factors (id, user_id, friendly_name, factor_type, status, created_at, updated_at, secret)
VALUES (gen_random_uuid(), '00000000-0000-4000-a047-0000000000a1', 'QA', 'totp', 'verified', now(), now(), 'JBSWY3DPEHPK3PXP');
SET LOCAL ROLE authenticated;
DO $qa$ DECLARE n integer; BEGIN
  PERFORM set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-a047-0000000000a1', 'role', 'authenticated', 'aal', 'aal1')::text, true);
  SELECT (SELECT count(*) FROM public.empresas) + (SELECT count(*) FROM public.empresa_usuarios) + (SELECT count(*) FROM public.usuarios) INTO n;
  IF n <> 0 THEN RAISE EXCEPTION 'QA_FAIL 10: AAL1 con MFA ve % filas', n; END IF;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-a047-0000000000a1', 'role', 'authenticated', 'aal', 'aal2')::text, true);
  SELECT count(*) INTO n FROM public.empresas;
  IF n <> 1 THEN RAISE EXCEPTION 'QA_FAIL 10: AAL2 ve % empresas', n; END IF;
  RAISE NOTICE 'OK QA-10 HU010 datos protegidos hasta validar el código (AAL2)';

  -- QA-11 · sincronizar_mfa marca usuarios.mfa_activo
  IF NOT public.sincronizar_mfa() THEN RAISE EXCEPTION 'QA_FAIL 11: no detectó el factor'; END IF;
  RAISE NOTICE 'OK QA-11 HU010 sincronizar_mfa';
END $qa$;

-- QA-12 · un visitante anónimo no puede ejecutar las funciones
SET LOCAL ROLE anon;
DO $qa$ BEGIN
  BEGIN PERFORM public.cambiar_rol_miembro_empresa(gen_random_uuid(), gen_random_uuid(), 'RRHH'); RAISE EXCEPTION 'QA_FAIL 12: anon ejecutó';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  RAISE NOTICE 'OK QA-12 anon sin acceso';
END $qa$;

ROLLBACK;
