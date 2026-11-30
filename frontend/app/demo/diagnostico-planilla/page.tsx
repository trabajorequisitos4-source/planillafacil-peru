import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "../../../lib/supabase/server";

type Props={searchParams:Promise<{periodo?:string}>};
type Control={
 control:string;resultado:string;detalle:string;bloquea_emision:boolean;
};
type Normativa={
 total_conceptos:number;total_expedientes:number;pendientes:number;
 evidencias_revisadas:number;observadas:number;descartadas:number;
 reglas_listas_para_calculo:number;estado_emision:string;
};
const nombres:Record<string,string>={
 TRABAJADORES:"Trabajadores",
 PENSIONES:"Parámetros ONP/AFP",
 REGLAS_LABORALES:"Tratamiento de conceptos",
 AJUSTES_HIPOTETICOS:"Ajustes de simulación",
};
const colores:Record<string,string>={
 OK:"bg-emerald-100 text-emerald-900",
 BLOQUEADO:"bg-rose-100 text-rose-900",
 INFORMATIVO:"bg-slate-100 text-slate-700",
 REQUIERE_REVISION:"bg-amber-100 text-amber-900",
};
async function Contenido({searchParams}:Props){
 await connection();
 const {periodo:seleccion}=await searchParams;
 const periodo=seleccion&&/^\d{4}-(0[1-9]|1[0-2])$/.test(seleccion)
  ? seleccion:"2026-11";
 const supabase=await createClient();
 const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user)redirect("/login");

 const {data,error}=await supabase.rpc("diagnostico_previo_planilla_demo",{
  p_periodo:`${periodo}-01`,
 });
 const resultados=(data??[]) as Control[];
 const bloqueos=resultados.filter(c=>c.bloquea_emision).length;
 const {data:controlNormativo,error:errorNormativo}=await supabase.rpc(
  "reporte_control_normativo_demo"
 );
 const normativa=(!errorNormativo && controlNormativo?.[0]
  ? controlNormativo[0] : null) as Normativa|null;

 return <main className="min-h-screen bg-slate-100 px-5 py-8 text-slate-900">
  <div className="mx-auto max-w-4xl space-y-6">
   <Link href="/demo/planillas" className="text-blue-700 underline">
    Volver a planillas
   </Link>
   <header>
    <p className="text-sm font-semibold text-blue-700">CONTROL DE CALIDAD DEL CÁLCULO</p>
    <h1 className="mt-2 text-3xl font-bold">Diagnóstico previo a planillas</h1>
    <p className="mt-2 text-slate-600">
     Esta revisión comprueba la preparación técnica y normativa de un periodo.
     Un resultado pensionario correcto no implica que toda la planilla esté lista.
    </p>
   </header>

   <section className="rounded-xl bg-white p-6 shadow-sm">
    <form method="get" className="flex flex-wrap items-end gap-3">
     <label className="flex flex-col gap-2 text-sm">
      Periodo
      <input type="month" name="periodo" defaultValue={periodo}
       className="rounded-lg border p-3" required/>
     </label>
     <button className="rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white">
      Comprobar periodo
     </button>
    </form>
   </section>

   {error?(
    <p role="alert" className="rounded-xl bg-amber-50 p-5 text-amber-950">
     No se pudo consultar el diagnóstico. Comprueba que la demostración esté activa.
    </p>
   ):(
    <>
     <section className="rounded-xl bg-white p-6 shadow-sm">
      <p className="text-sm text-slate-600">Preparación del periodo</p>
      <h2 className="mt-2 text-2xl font-bold">
       {bloqueos>0?"No apto para emisión de planilla":"Controles básicos comprobados"}
      </h2>
      <p className="mt-2 text-sm text-slate-600">
       {bloqueos} bloqueo(s) registrado(s). Este prototipo no emite planillas
       legales aunque ciertos controles sean satisfactorios.
      </p>
     </section>
     <section className="space-y-3">
      {resultados.map(r=>
       <article key={r.control} className="rounded-xl bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
         <h3 className="text-lg font-bold">{nombres[r.control]??r.control}</h3>
         <span className={`rounded-full px-3 py-1 text-xs font-semibold ${colores[r.resultado]??"bg-slate-100"}`}>
          {r.resultado.replaceAll("_"," ")}
         </span>
        </div>
        <p className="mt-2 text-sm text-slate-600">{r.detalle}</p>
       </article>
      )}
     </section>
    </>
   )}

   {normativa&&<section className="rounded-xl bg-white p-6 shadow-sm">
    <h2 className="text-lg font-bold">Seguimiento documental de conceptos</h2>
    <p className="mt-2 text-sm text-slate-600">
     {normativa.total_conceptos} conceptos, {normativa.total_expedientes} expedientes,
     {normativa.pendientes} pendientes y {normativa.evidencias_revisadas} evidencias examinadas.
    </p>
    <p className="mt-3 font-semibold text-rose-800">
     Reglas habilitadas para cálculo legal: {normativa.reglas_listas_para_calculo}.
     La emisión de nómina integral permanece bloqueada.
    </p>
    <Link href="/demo/revision-normativa"
     className="mt-3 inline-block font-semibold text-blue-700 underline">
     Gestionar evidencias
    </Link>
   </section>}

   <div className="flex flex-wrap gap-4 text-sm font-semibold text-blue-700">
    <Link href="/demo/revision-normativa" className="underline">
     Seguimiento de evidencias normativas
    </Link>
    <Link href={`/demo/conceptos-laborales?periodo=${periodo}`} className="underline">
     Ver bases de cálculo pendientes
    </Link>
    <Link href={`/demo/escenarios-planilla?periodo=${periodo}`} className="underline">
     Ir al laboratorio de escenarios
    </Link>
   </div>
   <p className="text-xs text-slate-600">
    El diagnóstico no autoriza descuentos, impuestos, liquidaciones,
    emisión de boletas ni presentación de PLAME.
   </p>
  </div>
 </main>;
}
export default function DiagnosticoPlanillaPage(props:Props){
 return <Suspense fallback={<main className="p-8">Revisando periodo...</main>}>
  <Contenido {...props}/>
 </Suspense>;
}
