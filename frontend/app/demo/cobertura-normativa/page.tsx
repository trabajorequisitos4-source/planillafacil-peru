import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "../../../lib/supabase/server";

type Props={searchParams:Promise<{periodo?:string}>};
type Item={
 codigo:string;nombre:string;ambito:string;expedientes:number;
 pendientes:number;revisados:number;observados:number;
 descartados:number;tiene_evidencia_revisada:boolean;
 habilitado_para_calculo:boolean;
};
const AMBITOS=[
 ["ONP","ONP"],["AFP","AFP"],["ESSALUD","EsSalud"],
 ["RENTA_QUINTA","Renta quinta"],["CTS","CTS"],["GRATIFICACIONES","Gratificaciones"],
] as const;

function estado(item:Item|undefined){
 if(!item||item.expedientes===0)return "Sin expediente";
 if(item.revisados>0)return "Evidencia examinada";
 if(item.pendientes>0)return "Pendiente";
 if(item.observados>0)return "Observada";
 return "Descartada";
}

async function Contenido({searchParams}:Props){
 await connection();
 const {periodo:valor}=await searchParams;
 const periodo=valor&&/^\d{4}-(0[1-9]|1[0-2])$/.test(valor)
 ? valor:"2026-11";
 const supabase=await createClient();
 const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user)redirect("/login");
 const {data,error}=await supabase.rpc("matriz_cobertura_evidencias_demo",{
  p_periodo:`${periodo}-01`,
 });
 const registros=(data??[]) as Item[];
 const agrupados=new Map<string,{nombre:string;celdas:Map<string,Item>}>();
 for(const item of registros){
  if(!agrupados.has(item.codigo)){
   agrupados.set(item.codigo,{nombre:item.nombre,celdas:new Map()});
  }
  agrupados.get(item.codigo)!.celdas.set(item.ambito,item);
 }
 const revisiones=registros.filter(i=>i.tiene_evidencia_revisada).length;
 const pendientes=registros.filter(i=>i.pendientes>0).length;
 const habilitadas=registros.filter(i=>i.habilitado_para_calculo).length;

 return <main className="min-h-screen bg-slate-100 px-5 py-8 text-slate-900">
  <div className="mx-auto max-w-6xl space-y-6">
   <Link href="/demo/conceptos-laborales" className="text-blue-700 underline">
    Volver a conceptos laborales
   </Link>
   <header>
    <p className="text-sm font-semibold text-blue-700">COBERTURA DE EVIDENCIAS</p>
    <h1 className="mt-2 text-3xl font-bold">Mapa de revisión por concepto y base</h1>
    <p className="mt-2 text-slate-600">
     Cada casilla representa una combinación de concepto laboral y base.
     Un documento examinado no implica que la base esté legalmente aprobada.
    </p>
   </header>
   <section className="rounded-xl bg-white p-5 shadow-sm">
    <form method="get" className="flex flex-wrap items-end gap-3">
     <label className="flex flex-col gap-2 text-sm">Periodo
      <input type="month" name="periodo" defaultValue={periodo}
       required className="rounded-lg border p-3"/>
     </label>
     <button className="rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white">
      Consultar cobertura
     </button>
    </form>
    <div className="mt-5 grid gap-3 sm:grid-cols-4">
     {([
      ["Comprobaciones posibles",registros.length],
      ["Evidencia examinada",revisiones],
      ["Evidencia pendiente",pendientes],
      ["Habilitadas para pago",habilitadas],
     ] as [string,number][]).map(([titulo,n])=>
      <div key={titulo} className="rounded-lg bg-slate-50 p-4">
       <p className="text-sm text-slate-600">{titulo}</p>
       <p className="mt-1 text-2xl font-bold">{n}</p>
      </div>)}
    </div>
   </section>
   {error?<p role="alert" className="rounded-xl bg-amber-50 p-5 text-amber-900">
    No se pudo cargar la matriz. Verifica que tu demostración siga activa.
   </p>:(
    <section className="overflow-x-auto rounded-xl bg-white shadow-sm">
     <table className="w-full min-w-[1120px] border-collapse text-left text-sm">
      <thead className="bg-slate-50">
       <tr>
        <th className="min-w-[180px] p-3">Concepto</th>
        {AMBITOS.map(([codigo,titulo])=>
         <th key={codigo} className="min-w-[140px] p-3">{titulo}</th>)}
       </tr>
      </thead>
      <tbody>{Array.from(agrupados.entries()).map(([codigo,grupo])=>
       <tr key={codigo} className="border-t">
        <th scope="row" className="p-3 align-top">
         <p className="font-semibold">{grupo.nombre}</p>
         <p className="mt-1 text-xs text-slate-500">{codigo}</p>
        </th>
        {AMBITOS.map(([ambito])=>{
         const dato=grupo.celdas.get(ambito);
         return <td key={ambito} className="p-3 align-top">
          <p className={`text-xs font-semibold ${dato?.revisados?"text-emerald-900":
           dato?.pendientes?"text-amber-900":"text-slate-500"}`}>
           {estado(dato)}
          </p>
          {dato&&dato.expedientes>0&&
           <p className="mt-1 text-xs text-slate-500">
            {dato.expedientes} expediente(s)
           </p>}
         </td>;
        })}
       </tr>)}</tbody>
     </table>
     {registros.length===0&&<p className="p-5 text-slate-600">
      No existen conceptos vigentes para este periodo.
     </p>}
    </section>
   )}
   <section className="rounded-xl bg-white p-6 shadow-sm">
    <h2 className="text-lg font-bold">Cómo completar la revisión documental</h2>
    <p className="mt-2 text-sm text-slate-600">
     Presenta una fuente oficial verificable para cada base relevante,
     solicita revisión a una segunda cuenta y conserva el expediente.
     Incluso con todas las evidencias examinadas, ninguna casilla se habilita
     para pago sin una aprobación contable y legal independiente.
    </p>
    <Link href="/demo/revision-normativa"
      className="mt-4 inline-block rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white">
      Gestionar expedientes
    </Link>
   </section>
  </div>
 </main>;
}

export default function CoberturaNormativaPage(props:Props){
 return <Suspense fallback={<main className="p-8">Cargando cobertura...</main>}>
  <Contenido {...props}/>
 </Suspense>;
}
