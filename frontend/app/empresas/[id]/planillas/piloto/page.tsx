import Link from "next/link";
import {pilotoHabilitado} from "../../../../../lib/mype/publicacion";
import { Suspense } from "react";
import { connection } from "next/server";
import Simulador from "../simulador";
import Lote from "../lote";
import Beneficios from "../beneficios";
import Liquidacion from "../liquidacion";
import Boleta from "../boleta";
import NominaIntegrada from "../nomina-integrada";
import { notFound, redirect } from "next/navigation";
import { createClient } from "../../../../../lib/supabase/server";
import { UUID, soles } from "../../../../../lib/mensajes-sprint2";
import { parametroVigente, type Parametro } from "../../../../../lib/mype/parametros";
import { limitesMes, seleccionarVigencia, type Vigencia } from "../../../../../lib/mype/periodo";

type Historial = Vigencia & { sueldo_basico: number; regimen_trabajador: string; sistema_pension: string; codigo_afp: string | null; tipo_comision: string | null };
type Trabajador = { id_trabajador: string; nombres: string; apellidos: string; fecha_ingreso: string; fecha_cese: string | null; historial_laboral: Historial[] };
async function Contenido({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{periodo?:string}>}) {
 await connection();
 const [{id},{periodo}] = await Promise.all([params,searchParams]);
 if (!UUID.test(id)) notFound();
 const supabase = await createClient();
 const {data:{user},error:authError} = await supabase.auth.getUser();
 if (authError || !user) redirect("/login");
 if (!pilotoHabilitado()) {
   return <main className="mx-auto max-w-3xl space-y-4 px-4 py-12">
     <h1 className="text-2xl font-bold">Piloto de nóminas en preparación</h1>
     <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
       El motor MYPE todavía requiere validar tasas, historial laboral, asistencia,
       beneficios y cierre mensual. No se pueden calcular ni guardar nóminas empresariales
       desde esta versión.
     </p>
     <Link className="text-indigo-700 underline" href={`/empresas/${id}/trabajadores`}>Volver a trabajadores</Link>
   </main>;
 }
 const {data:rol,error:rolError} = await supabase.rpc("mi_rol_en_empresa",{p_id_empresa:id});
 if (rolError || !["DUENO","CONTADOR"].includes(String(rol))) notFound();
 const {data:empresa,error:empresaError} = await supabase.from("empresas").select("razon_social,regimen_empresa").eq("id_empresa",id).maybeSingle();
 if (empresaError || !empresa) notFound();
 const mes = periodo ?? new Intl.DateTimeFormat("sv-SE",{timeZone:"America/Lima",year:"numeric",month:"2-digit"}).format(new Date());
 const limites = limitesMes(mes);
 let lista: Trabajador[] = [];
 let fallo = false;
 if (limites && ["MICRO","PEQUENA"].includes(empresa.regimen_empresa)) {
   const {data,error} = await supabase.from("trabajadores").select("id_trabajador,nombres,apellidos,fecha_ingreso,fecha_cese,historial_laboral(vigente_desde,vigente_hasta,sueldo_basico,regimen_trabajador,sistema_pension,codigo_afp,tipo_comision)").eq("id_empresa",id).lte("fecha_ingreso",limites.fin).or("fecha_cese.is.null,fecha_cese.gte."+limites.inicio).order("id_trabajador").limit(101);
   fallo = Boolean(error) || (data?.length ?? 0)>100;
   if (!fallo) lista = (data ?? []) as Trabajador[];
 }
 const {error:errorPersistencia}=await supabase.from("mype_periodos_piloto").select("periodo").eq("id_empresa",id).limit(1);
 const persistencia=!errorPersistencia;
 const pension = new Map<string,string>();
 if(limites && !fallo && lista.length){
   const {data:tasas,error:errorTasas}=await supabase.from("parametros_laborales_versiones").select("codigo,alcance,estado,valor,vigencia_desde,vigencia_hasta,fuente_url").eq("estado","APROBADO").in("codigo",["ONP_TASA","AFP_APORTE","AFP_PRIMA","AFP_TOPE_SEGURO","AFP_COMISION_FLUJO","AFP_COMISION_SALDO"]).lte("vigencia_desde",limites.fin).or("vigencia_hasta.is.null,vigencia_hasta.gt."+limites.inicio);
   for(const t of lista){
     const h=seleccionarVigencia(t.historial_laboral,limites.inicio,limites.fin);
     if(!h || t.fecha_ingreso>limites.inicio || (t.fecha_cese && t.fecha_cese<limites.fin)) continue;
     if(!["MICRO_REMYPE","PEQUENA_REMYPE","GENERAL_728"].includes(h.regimen_trabajador)) continue;
     if(!["ONP","AFP"].includes(h.sistema_pension)||!Number.isFinite(Number(h.sueldo_basico))||Number(h.sueldo_basico)<=0) continue;
     try {
       if(errorTasas)throw Error("No se pudieron consultar tasas");
       const valor=(codigo:string,alcance="GENERAL")=>parametroVigente((tasas??[]) as Parametro[],codigo,alcance,limites.inicio,limites.fin);
       if(h.sistema_pension==="ONP")valor("ONP_TASA");
       else {valor("AFP_APORTE");valor("AFP_PRIMA");valor("AFP_TOPE_SEGURO");if(!h.codigo_afp||!["MIXTA","FLUJO"].includes(h.tipo_comision??""))throw Error("AFP incompleta");valor(h.tipo_comision==="FLUJO"?"AFP_COMISION_FLUJO":"AFP_COMISION_SALDO",h.codigo_afp);}
     } catch {pension.set(t.id_trabajador,"Bloqueado: falta vigencia completa aprobada");continue;}
     const {data,error}=await supabase.rpc("calcular_pension_periodo",{p_remuneracion:h.sueldo_basico,p_periodo:limites.inicio,p_sistema:h.sistema_pension,p_afp:h.codigo_afp,p_tipo_comision:h.tipo_comision==="MIXTA"?"SALDO":h.tipo_comision});
     const fila=Array.isArray(data)?data[0]:null;
     const descuento=Number(fila?.descuento_total);
     pension.set(t.id_trabajador,!error&&fila&&fila.descuento_total!=null&&Number.isFinite(descuento)&&descuento>=0&&descuento<=Number(h.sueldo_basico)?soles(descuento):"Bloqueado: revisar parámetros o configuración");
   }
 }
 return <main className="space-y-5">
 <Link className="underline" href={`/empresas/${id}/trabajadores`}>Volver a trabajadores</Link>
 <h1 className="text-2xl font-bold">Preparar planilla · {empresa.razon_social}</h1>
 <p className="rounded-xl bg-amber-50 p-4 text-amber-900">Piloto MYPE: diagnóstico de datos, no genera pagos ni emite boletas oficiales.</p>
 <form className="flex flex-wrap gap-3 items-end"><label>Mes <input className="border rounded p-2" type="month" name="periodo" defaultValue={mes} required /></label><button className="rounded bg-slate-900 text-white p-2">Revisar personal</button></form>
 {!limites ? <p>Periodo inválido.</p> : !["MICRO","PEQUENA"].includes(empresa.regimen_empresa) ? <p>Empresa fuera del alcance del piloto MYPE.</p> : fallo ? <p>No se pudo revisar la lista completa. El piloto admite hasta 100 trabajadores por consulta.</p> : <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr><th>Trabajador</th><th>Sueldo registrado</th><th>Régimen declarado</th><th>Pensión estimada (solo sueldo básico)</th><th>Diagnóstico</th></tr></thead><tbody>{lista.map(t=>{
 const h=seleccionarVigencia(t.historial_laboral,limites.inicio,limites.fin);
 const completo=t.fecha_ingreso<=limites.inicio && (!t.fecha_cese || t.fecha_cese>=limites.fin);
 return <tr key={t.id_trabajador} className="border-t"><td className="p-3">{t.apellidos}, {t.nombres}</td><td>{h ? soles(h.sueldo_basico):"—"}</td><td>{h?.regimen_trabajador ?? "—"}</td><td>{pension.get(t.id_trabajador) ?? "No calculado"}</td><td>{!completo?"Ingreso o cese durante el mes":!h?"Revisar historial y vigencias":"Historial completo; falta validar reglas y parámetros"}</td></tr>;
 })}</tbody></table>{lista.length===0 && <p>No hay trabajadores para este periodo.</p>}</div>}
 {limites&&!fallo&&["MICRO","PEQUENA"].includes(empresa.regimen_empresa)&&<NominaIntegrada key={mes} empresa={id} periodo={mes} persistencia={persistencia} trabajadores={lista.map(t=>({id:t.id_trabajador,nombre:t.apellidos+", "+t.nombres}))}/>}
 {["MICRO","PEQUENA"].includes(empresa.regimen_empresa) && <details className="space-y-3"><summary className="font-semibold cursor-pointer">Herramientas de simulación ficticia y pruebas</summary><Simulador/><Lote/><Beneficios/><Liquidacion/><Boleta/></details>}
 </main>;
}

export default function Page(props: {params:Promise<{id:string}>;searchParams:Promise<{periodo?:string}>}) { return <Suspense fallback={<p>Cargando planilla…</p>}><Contenido {...props}/></Suspense>; }
