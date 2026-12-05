-- Propuesta para base aislada. Guarda exclusivamente declaraciones de entrada NO oficiales.
-- No existe estado CERRADO/PAGADO ni se almacenan resultados que el cliente pueda falsificar.
begin;
create unique index mype_trabajadores_empresa_id_idx on public.trabajadores(id_empresa,id_trabajador);
create table public.mype_periodos_piloto(
 id_empresa uuid not null references public.empresas(id_empresa) on delete restrict,
 periodo date not null check (extract(day from periodo)=1),
 creado_por uuid not null default auth.uid() references auth.users(id),
 creado_en timestamptz not null default now(),
 primary key(id_empresa,periodo)
);
create table public.mype_entradas_piloto(
 id_empresa uuid not null,
 periodo date not null,
 id_trabajador uuid not null,
 revision integer not null check(revision>0),
 datos_declarados jsonb not null check(jsonb_typeof(datos_declarados)='object' and octet_length(datos_declarados::text)<=16000),
 creado_por uuid not null default auth.uid() references auth.users(id),
 creado_en timestamptz not null default now(),
 primary key(id_empresa,periodo,id_trabajador,revision),
 foreign key(id_empresa,periodo) references public.mype_periodos_piloto(id_empresa,periodo) on delete restrict,
 foreign key(id_empresa,id_trabajador) references public.trabajadores(id_empresa,id_trabajador) on delete restrict
);
alter table public.mype_periodos_piloto enable row level security;
alter table public.mype_entradas_piloto enable row level security;
revoke all on public.mype_periodos_piloto,public.mype_entradas_piloto from public,anon,authenticated;
grant select on public.mype_periodos_piloto,public.mype_entradas_piloto to authenticated;
grant insert(id_empresa,periodo) on public.mype_periodos_piloto to authenticated;
grant insert(id_empresa,periodo,id_trabajador,datos_declarados) on public.mype_entradas_piloto to authenticated;
create policy mype_periodos_leer on public.mype_periodos_piloto for select to authenticated using ((select public.mi_rol_en_empresa(id_empresa)) in ('DUENO','CONTADOR') and (select public.sesion_cumple_mfa()));
create policy mype_periodos_insertar on public.mype_periodos_piloto for insert to authenticated with check (creado_por=(select auth.uid()) and (select public.mi_rol_en_empresa(id_empresa)) in ('DUENO','CONTADOR') and (select public.sesion_cumple_mfa()));
create policy mype_entradas_leer on public.mype_entradas_piloto for select to authenticated using ((select public.mi_rol_en_empresa(id_empresa)) in ('DUENO','CONTADOR') and (select public.sesion_cumple_mfa()));
create policy mype_entradas_insertar on public.mype_entradas_piloto for insert to authenticated with check (creado_por=(select auth.uid()) and (select public.mi_rol_en_empresa(id_empresa)) in ('DUENO','CONTADOR') and (select public.sesion_cumple_mfa()));
-- La revisión y fecha son generadas por el servidor, incluso en un INSERT directo.
create function public.mype_asignar_revision() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 select coalesce(max(e.revision),0)+1 into new.revision from public.mype_entradas_piloto e where e.id_empresa=new.id_empresa and e.periodo=new.periodo and e.id_trabajador=new.id_trabajador;
 return new;
end $$;
revoke all on function public.mype_asignar_revision() from public,anon,authenticated;
create trigger mype_revision before insert on public.mype_entradas_piloto for each row execute function public.mype_asignar_revision();
create function public.mype_registrar_entrada(p_empresa uuid,p_periodo date,p_trabajador uuid,p_datos jsonb)
returns integer language plpgsql security invoker set search_path='' as $$
declare v_revision integer;
begin
 if (select auth.uid()) is null or coalesce(public.mi_rol_en_empresa(p_empresa),'') not in ('DUENO','CONTADOR') or public.sesion_cumple_mfa() is distinct from true then
  raise exception 'Sin autorización' using errcode='42501';
 end if;
 if p_periodo is null or extract(day from p_periodo)<>1 or p_datos is null or jsonb_typeof(p_datos)<>'object' or octet_length(p_datos::text)>16000 then
  raise exception 'Entrada inválida' using errcode='22023';
 end if;
 insert into public.mype_periodos_piloto(id_empresa,periodo) values(p_empresa,p_periodo) on conflict do nothing;
 insert into public.mype_entradas_piloto(id_empresa,periodo,id_trabajador,datos_declarados) values(p_empresa,p_periodo,p_trabajador,p_datos) returning revision into v_revision;
 return v_revision;
end $$;
revoke all on function public.mype_registrar_entrada(uuid,date,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.mype_registrar_entrada(uuid,date,uuid,jsonb) to authenticated;
commit;
