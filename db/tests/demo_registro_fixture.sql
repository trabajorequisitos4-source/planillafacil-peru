-- Solo PostgreSQL desechable, después de fixture MYPE.
create table public.demo_trabajadores(id_trabajador uuid primary key default gen_random_uuid(),id_demo uuid not null,nombres varchar(100) not null,apellidos varchar(100) not null,cargo varchar(100) not null,sueldo numeric not null,fecha_ingreso date not null,sistema_pension varchar(20) default 'SIN_ASIGNAR');
alter table public.demo_trabajadores enable row level security;
grant select,insert,update on public.demo_trabajadores to authenticated;
create policy demo_fixture_select on public.demo_trabajadores for select to authenticated using (id_demo=auth.uid());
create policy demo_fixture_insert on public.demo_trabajadores for insert to authenticated with check (id_demo=auth.uid());
create policy demo_fixture_update on public.demo_trabajadores for update to authenticated using (id_demo=auth.uid()) with check (id_demo=auth.uid());
insert into public.demo_trabajadores(id_demo,nombres,apellidos,cargo,sueldo,fecha_ingreso) values
('00000000-0000-4000-8000-000000000001','Persona','Prueba','Profesor',1100,'2011-11-11'),
('00000000-0000-4000-8000-000000000001','Persona','Prueba','Profesor',1100,'2011-11-11'),
('00000000-0000-4000-8000-000000000001','Histórico','Inválido','Cargo',477,'1155-03-12');
