set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
do $qa$
declare d uuid:='00000000-0000-4000-8000-000000000001'; w uuid;
begin
 if (select count(*) from public.demo_trabajadores)<>3 then raise exception 'Se alteraron datos históricos'; end if;
 begin insert into public.demo_trabajadores(id_demo,nombres,apellidos,cargo,sueldo,fecha_ingreso) values(d,' PERSONA ','Prueba','profesor',1100,'2011-11-11'); raise exception 'Aceptó ficha anterior repetida'; exception when unique_violation then null; end;
 begin insert into public.demo_trabajadores(id_demo,nombres,apellidos,cargo,sueldo,fecha_ingreso) values(d,'Edad','Media','Cargo',477,'1155-03-12'); raise exception 'Aceptó fecha medieval'; exception when check_violation then null; end;
 begin insert into public.demo_trabajadores(id_demo,nombres,apellidos,cargo,sueldo,fecha_ingreso) values(d,'Fecha','Futura','Cargo',1500,'9999-01-01'); raise exception 'Aceptó fecha futura'; exception when check_violation then null; end;
 begin insert into public.demo_trabajadores(id_demo,nombres,apellidos,cargo,sueldo,fecha_ingreso) values(d,'Sueldo','Cero','Cargo',0,'2024-01-01'); raise exception 'Aceptó sueldo cero'; exception when check_violation then null; end;
 insert into public.demo_trabajadores(id_demo,nombres,apellidos,cargo,sueldo,fecha_ingreso,registro_validado) values(d,'Nueva','Persona','Cargo',1500,'2024-01-01',false) returning id_trabajador into w;
 if not (select registro_validado from public.demo_trabajadores where id_trabajador=w) then raise exception 'Marca manipulable'; end if;
 begin insert into public.demo_trabajadores(id_demo,nombres,apellidos,cargo,sueldo,fecha_ingreso) values(d,'NUEVA','Persona','Cargo',1500,'2024-01-01'); raise exception 'Aceptó duplicado nuevo'; exception when unique_violation then null; end;
 update public.demo_trabajadores set sistema_pension='ONP' where id_trabajador=w;
 if (select count(*) from public.demo_trabajadores)<>4 then raise exception 'Conteo incorrecto'; end if;
end $qa$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',false);
do $qa$ begin
 if (select count(*) from public.demo_trabajadores)<>0 then raise exception 'Fuga demo'; end if;
 insert into public.demo_trabajadores(id_demo,nombres,apellidos,cargo,sueldo,fecha_ingreso) values('00000000-0000-4000-8000-000000000002','Nueva','Persona','Cargo',1500,'2024-01-01');
end $qa$;
reset role;
select 'QA registro demo: duplicados, fechas, salarios, RLS y preservación de históricos OK' as resultado;
