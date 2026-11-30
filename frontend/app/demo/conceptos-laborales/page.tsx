import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "../../../lib/supabase/server";

type Props={searchParams:Promise<{periodo?:string}>};
type Regla={
 codigo:string;nombre:string;categoria:string;estado:string;
 vigente_desde:string;vigente_hasta:string|null;
 afecta_onp:boolean|null;afecta_afp:boolean|null;
 afecta_essalud:boolean|null;afecta_renta_quinta:boolean|null;
 afecta_cts:boolean|null;afecta_gratificaciones:boolean|null;
 fundamento_url:string;criterio:string;habilitado_para_calculo:boolean;
};

const bases:{campo:keyof Regla;nombre:string}[]=[
 {campo:"afecta_onp",nombre:"ONP"},
 {campo:"afecta_afp",nombre:"AFP"},
 {campo:"afecta_essalud",nombre:"EsSalud"},
 {campo:"afecta_renta_quinta",nombre:"Renta 5.ª"},
 {campo:"afecta_cts",nombre:"CTS"},
 {campo:"afecta_gratificaciones",nombre:"Gratificaciones"},
];

async function Contenido({searchParams}:Props){
 await connection();
 const {periodo:seleccion}=await searchParams;
 const periodo=seleccion&&/^\d{4}-(0[1-9]|1[0-2])$/.test(seleccion)
 ? seleccion:"2026-11";

 const supabase=await createClient();
 const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user)redirect("/login");

 const {data,error}=await supabase.rpc("matriz_conceptos_laborales_demo",{
  p_periodo:`${periodo}-01`,
 });
 const reglas=(data??[]) as Regla[];
 const validados=reglas.filter(r=>r.habilitado_para_calculo).length;

 return <main className="min-h-screen bg-slate-100 p-5 text-slate-900">
  <div className="mx-auto max-w-6xl space-y-6">
   <Link href="/demo/planillas" className="text-blue-700 underline">
    Volver a planillas
   </Link>
   <Link href="/demo/revision-normativa" className="font-semibold text-blue-700 underline">
    Presentar y revisar evidencias normativas
   </Link>
   <Link href="/demo/cobertura-normativa" className="ml-4 font-semibold text-blue-700 underline">
    Ver cobertura de las 30 comprobaciones
   </Link>
   <header>
    <p className="text-sm font-bold text-blue-700">CONTROL DE NORMATIVA · PERÚ</p>
    <h1 className="mt-2 text-3xl font-bold">
     Matriz de conceptos y bases de cálculo
    </h1>
    <p className="mt-2 text-slate-600">
     Esta matriz sirve para revisar el tratamiento laboral de cada concepto
     antes de incorporarlo al motor de planillas. Ninguna clasificación pendiente
     puede generar aportes, impuestos o descuentos oficiales.
    </p>
   </header>

   <section className="rounded-xl bg-white p-5 shadow-sm">
    <form method="get" className="flex flex-wrap items-end gap-3">
     <label className="flex flex-col gap-2 text-sm">
      Periodo de referencia
      <input type="month" name="periodo" defaultValue={periodo}
       required className="rounded-lg border p-3"/>
     </label>
     <button className="rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white">
      Consultar vigencia
     </button>
    </form>
    <div className="mt-5 grid gap-3 sm:grid-cols-3">
     {([
      ["Conceptos identificados",reglas.length],
      ["Listos para cálculo oficial",validados],
      ["Pendientes de validación",reglas.length-validados],
     ] as [string,number][]).map(([nombre,valor])=>
      <div key={nombre} className="rounded-lg bg-slate-50 p-4">
       <p className="text-sm text-slate-600">{nombre}</p>
       <p className="mt-1 text-2xl font-bold">{valor}</p>
      </div>
     )}
    </div>
   </section>

   {error?<p role="alert" className="rounded-lg bg-amber-50 p-4 text-amber-900">
    No fue posible consultar la matriz para este periodo.
   </p>:reglas.length===0?<p className="rounded-lg bg-white p-5">
    No existen reglas de referencia para el periodo seleccionado.
   </p>:(
    <section className="overflow-x-auto rounded-xl bg-white shadow-sm">
     <div className="p-5">
      <h2 className="text-xl font-bold">Tratamiento por base</h2>
      <p className="mt-1 text-sm text-slate-600">
       «Por validar» significa que aún no hay una decisión normativa aprobada.
       No equivale a «no afecto» ni a tasa cero.
      </p>
     </div>
     <table className="w-full min-w-[1150px] border-collapse text-left text-sm">
      <thead className="bg-slate-50">
       <tr>
        <th className="p-3">Concepto</th>
        {bases.map(b=><th key={b.campo} className="p-3">{b.nombre}</th>)}
        <th className="p-3">Estado</th>
       </tr>
      </thead>
      <tbody>{reglas.map(r=>
       <tr key={r.codigo} className="border-t">
        <td className="p-3">
         <p className="font-semibold">{r.nombre}</p>
         <p className="mt-1 text-xs text-slate-500">{r.codigo}</p>
        </td>
        {bases.map(b=>{
         const valor=r[b.campo];
         return <td key={b.campo} className="p-3 text-xs">
          {valor===null?"Por validar":valor===true?"Afecto":"No afecto"}
         </td>;
        })}
        <td className="p-3 text-amber-800">
         {r.habilitado_para_calculo?"Validado":"Pendiente"}
        </td>
       </tr>)}</tbody>
     </table>
    </section>
   )}

   {reglas.map(r=><section key={r.codigo}
    className="rounded-xl bg-white p-5 shadow-sm">
    <h2 className="text-lg font-bold">{r.nombre}</h2>
    <p className="mt-1 text-xs text-slate-500">
     {r.categoria.replaceAll("_"," ")} · Vigente en catálogo desde {r.vigente_desde}
     {r.vigente_hasta?` hasta ${r.vigente_hasta} (exclusivo)`:""}
    </p>
    <p className="mt-3 text-sm text-slate-700">{r.criterio}</p>
    <a href={r.fundamento_url} target="_blank" rel="noopener noreferrer"
      className="mt-3 inline-block font-semibold text-blue-700 underline">
      Consultar fuente oficial de referencia
    </a>
   </section>)}

   <section className="rounded-xl border border-amber-200 bg-white p-5">
    <h2 className="text-lg font-bold">Condiciones antes de activar cálculos reales</h2>
    <p className="mt-2 text-sm text-slate-700">
     Debemos validar cada concepto por régimen laboral, periodicidad,
     condiciones de pago, sustento documental y periodo de aplicación.
     La asignación familiar, horas extra, movilidad y gratificaciones
     no se pueden tratar como importes intercambiables.
    </p>
    <p className="mt-3 text-sm text-slate-700">
     Esta pantalla es de lectura. Las reglas se mantienen bloqueadas
     hasta contar con un proceso de aprobación legal y contable verificable.
    </p>
   </section>
  </div>
 </main>;
}

export default function ConceptosLegalesPage(props:Props){
 return <Suspense fallback={<main className="p-8">Consultando reglas laborales...</main>}>
  <Contenido {...props}/>
 </Suspense>;
}
