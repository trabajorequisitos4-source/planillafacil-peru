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
-- Serializa incluso los INSERT directos autorizados por RLS. Una simple
-- consulta MAX(revision)+1 sin bloqueo puede colisionar con envíos paralelos.
-- El candado es transaccional: PostgreSQL lo libera en COMMIT/ROLLBACK.
create function public.mype_asignar_revision() returns trigger language plpgsql security invoker set search_path='' as $mype_rev$
declare
 v_revision integer;
 v_datos jsonb;
begin
 perform pg_catalog.pg_advisory_xact_lock(
   pg_catalog.hashtextextended(
     new.id_empresa::text || ':' || new.periodo::text || ':' || new.id_trabajador::text, 0
   )
 );
 select e.revision, e.datos_declarados into v_revision, v_datos
 from public.mype_entradas_piloto e
 where e.id_empresa=new.id_empresa and e.periodo=new.periodo
   and e.id_trabajador=new.id_trabajador
 order by e.revision desc limit 1;
 if found and v_datos=new.datos_declarados then
   raise exception 'La misma entrada ya existe en la última revisión' using errcode='23505';
 end if;
 new.revision:=coalesce(v_revision,0)+1;
 return new;
end $mype_rev$;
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
 -- Guardado idempotente: un reintento idéntico devuelve la revisión existente,
 -- sin duplicarla. El trigger protege esta regla incluso en envíos simultáneos.
 begin
  insert into public.mype_entradas_piloto(id_empresa,periodo,id_trabajador,datos_declarados)
  values(p_empresa,p_periodo,p_trabajador,p_datos) returning revision into v_revision;
 exception when unique_violation then
  select e.revision into v_revision from public.mype_entradas_piloto e
  where e.id_empresa=p_empresa and e.periodo=p_periodo and e.id_trabajador=p_trabajador
    and e.datos_declarados=p_datos
  order by e.revision desc limit 1;
  if v_revision is null then raise; end if;
 end;
 return v_revision;
end $$;
revoke all on function public.mype_registrar_entrada(uuid,date,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.mype_registrar_entrada(uuid,date,uuid,jsonb) to authenticated;
commit;
