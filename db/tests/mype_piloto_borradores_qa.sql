-- Solo CI tras fixture y propuestas; no datos reales.
do $$ begin
 if (select count(*) from public.parametros_laborales_versiones)<>28 then raise exception 'Se esperaban 28 versiones propuestas'; end if;
 if (select count(*) from public.parametros_laborales_versiones where codigo like 'QUINTA_%' and vigencia_desde='2026-01-01' and vigencia_hasta='2027-01-01')<>10 then raise exception 'Escala tributaria anual incompleta'; end if;
 if exists(select 1 from public.parametros_laborales_versiones where estado<>'PENDIENTE') then raise exception 'No se permite aprobación automática'; end if;
end $$;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
select set_config('fixture.mfa','true',false);
do $$
declare a uuid:='00000000-0000-4000-8000-000000000011'; b uuid:='00000000-0000-4000-8000-000000000012'; t uuid:='00000000-0000-4000-8000-000000000021'; tb uuid:='00000000-0000-4000-8000-000000000022';
begin
 if public.mype_registrar_entrada(a,'2026-12-01',t,'{"prueba":1}')<>1 then raise exception 'Revision inicial'; end if;
 if public.mype_registrar_entrada(a,'2026-12-01',t,'{"prueba":1}')<>1 then raise exception 'Reintento idéntico debe reutilizar revisión'; end if;
 if public.mype_registrar_entrada(a,'2026-12-01',t,'{"prueba":2}')<>2 then raise exception 'Revision siguiente'; end if;
 if public.mype_registrar_entrada(a,'2026-12-01',t,'{"prueba":2}')<>2 then raise exception 'Segundo reintento idéntico debe reutilizar revisión'; end if;
 if (select count(*) from public.mype_entradas_piloto where id_empresa=a and id_trabajador=t)<>2 then raise exception 'Se duplicó una entrada por reintento'; end if;
 if (select count(*) from public.mype_periodos_piloto)<>1 then raise exception 'Periodo duplicado'; end if;
 begin perform public.mype_registrar_entrada(b,'2026-12-01',tb,'{}'); raise exception 'Acceso ajeno'; exception when insufficient_privilege then null; end;
 begin perform public.mype_registrar_entrada(a,'2026-12-01',tb,'{}'); raise exception 'Trabajador ajeno'; exception when foreign_key_violation then null; end;
 begin update public.mype_entradas_piloto set datos_declarados='{}'; raise exception 'Revision mutable'; exception when insufficient_privilege then null; end;
 begin insert into public.mype_entradas_piloto(id_empresa,periodo,id_trabajador,revision,datos_declarados) values(a,'2026-12-01',t,99,'{}'); raise exception 'Revision manipulable'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',false);
do $$ begin
 if (select count(*) from public.mype_entradas_piloto)<>0 then raise exception 'Fuga entre empresas'; end if;
 if public.mype_registrar_entrada('00000000-0000-4000-8000-000000000012','2026-12-01','00000000-0000-4000-8000-000000000022','{}')<>1 then raise exception 'Contador no puede registrar'; end if;
end $$;
select set_config('fixture.mfa','false',false);
do $$ begin
 if (select count(*) from public.mype_entradas_piloto)<>0 then raise exception 'Lectura sin MFA'; end if;
 begin perform public.mype_registrar_entrada('00000000-0000-4000-8000-000000000012','2026-12-01','00000000-0000-4000-8000-000000000022','{}'); raise exception 'Escritura sin MFA'; exception when insufficient_privilege then null; end;
end $$;
reset role;
select 'QA SQL piloto: parámetros pendientes, revisiones, duplicidad, roles, MFA y aislamiento OK' as resultado;
