-- REGISTRO DE MIGRACIÓN APLICADA PREVIAMENTE AL PROYECTO SUPABASE.
-- Nombre de migración remota: demo_registro_guard (2026-12-05).
-- No ejecutar de nuevo sobre una base existente: CREATE TRIGGER e índices ya existen.
-- Se conserva aquí exclusivamente para reconstrucción, comparación y auditoría.
-- Verificar pg_trigger y pg_indexes antes de cualquier restauración a nueva base.

-- Propuesta no destructiva: conserva fichas anteriores, bloquea nuevas inválidas/repetidas.
begin;
alter table public.demo_trabajadores add column registro_validado boolean not null default false;
create unique index demo_trabajadores_ficha_validada_unica on public.demo_trabajadores (
 id_demo, lower(btrim(regexp_replace(nombres,'[[:space:]]+',' ','g'))),
 lower(btrim(regexp_replace(apellidos,'[[:space:]]+',' ','g'))),
 lower(btrim(regexp_replace(cargo,'[[:space:]]+',' ','g'))), sueldo, fecha_ingreso
) where registro_validado;
create function public.validar_registro_trabajador_demo() returns trigger
language plpgsql security invoker set search_path='' as $guard$
begin
 new.nombres:=btrim(regexp_replace(new.nombres,'[[:space:]]+',' ','g'));
 new.apellidos:=btrim(regexp_replace(new.apellidos,'[[:space:]]+',' ','g'));
 new.cargo:=btrim(regexp_replace(new.cargo,'[[:space:]]+',' ','g'));
 if new.fecha_ingreso is null or new.fecha_ingreso<date '1950-01-01' or new.fecha_ingreso>(now() at time zone 'America/Lima')::date
 or new.sueldo is null or new.sueldo<=0 or new.sueldo>1000000 or round(new.sueldo,2)<>new.sueldo
 or coalesce(length(new.nombres),0) not between 2 and 100
 or coalesce(length(new.apellidos),0) not between 2 and 100
 or coalesce(length(new.cargo),0) not between 2 and 100
 then raise exception 'Datos de trabajador demo inválidos' using errcode='23514'; end if;
 if exists(select 1 from public.demo_trabajadores t
   where t.id_demo=new.id_demo and t.id_trabajador<>new.id_trabajador
   and lower(btrim(regexp_replace(t.nombres,'[[:space:]]+',' ','g')))=lower(new.nombres)
   and lower(btrim(regexp_replace(t.apellidos,'[[:space:]]+',' ','g')))=lower(new.apellidos)
   and lower(btrim(regexp_replace(t.cargo,'[[:space:]]+',' ','g')))=lower(new.cargo)
   and t.sueldo=new.sueldo and t.fecha_ingreso=new.fecha_ingreso)
 then raise exception 'Ficha demo repetida' using errcode='23505'; end if;
 new.registro_validado:=true;
 return new;
end $guard$;
revoke all on function public.validar_registro_trabajador_demo() from public,anon,authenticated;
create trigger validar_registro_trabajador_demo before insert or update of id_demo,nombres,apellidos,cargo,sueldo,fecha_ingreso,registro_validado on public.demo_trabajadores for each row execute function public.validar_registro_trabajador_demo();
commit;
