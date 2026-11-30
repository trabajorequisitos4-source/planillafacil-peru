import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "../../../lib/supabase/server";

type Props={searchParams:Promise<{periodo?:string;captura?:string;estado?:string}>};
type Control={
 codigo:string;grupo:string;estado:string;valor:number;detalle:string;bloquea_emision:boolean;
};
type Captura={
 id_captura:string;periodo:string;etiqueta:string;resultados:Control[];
 cantidad_bloqueos:number;hash_sha256:string;creado_en:string;
};
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const estilos:Record<string,string>={
 CORRECTO:"text-emerald-900",BLOQUEADO:"text-rose-900",
 REQUIERE_REVISION:"text-amber-900",INFORMATIVO:"text-slate-700",
};

async function Contenido({searchParams}:Props){
 await connection();
 const {periodo:mes,captura:seleccion,estado}=await searchParams;
 const periodo=mes&&/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)?mes:"2026-11";
 const supabase=await createClient();
 const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user)redirect("/login");
 const {data:demo,error:demoError}=await supabase.from("entornos_demo")
  .select("id_demo").eq("id_usuario",user.id).maybeSingle();
 if(demoError)throw new Error("No se pudo consultar la demostración.");

 const {data,error}=demo?await supabase.from("demo_control_calidad_capturas")
  .select("id_captura,periodo,etiqueta,resultados,cantidad_bloqueos,hash_sha256,creado_en")
  .eq("id_demo",demo.id_demo).eq("periodo",`${periodo}-01`)
  .order("creado_en",{ascending:false}).limit(20)
  :{data:[] as Captura[],error:null};
 const capturas=(data??[]) as Captura[];
 const seleccionado=seleccion&&UUID.test(seleccion)
  ? capturas.find(c=>c.id_captura===seleccion):undefined;

 return <main className="min-h-screen bg-slate-100 px-5 py-8 text-slate-900">
  <div className="mx-auto max-w-5xl space-y-6">
   <Link href={`/demo/control-calidad?periodo=${periodo}`}
    className="text-blue-700 underline">
    Volver al control mensual
   </Link>
   <header>
    <p className="text-sm font-bold text-blue-700">TRAZABILIDAD DE CONTROL INTERNO</p>
    <h1 className="mt-2 text-3xl font-bold">Historial del control de calidad</h1>
    <p className="mt-2 text-slate-600">
     Guarda y consulta los hallazgos de un mes en distintos momentos.
     El historial no modifica ni reemplaza las planillas emitidas.
    </p>
   </header>
   {estado==="guardado"&&<p role="status" className="rounded-xl bg-blue-50 p-4 text-blue-900">
    La captura se guardó con una huella de integridad.
   </p>}
   <section className="rounded-xl bg-white p-5 shadow-sm">
    <form method="get" className="flex flex-wrap items-end gap-3">
     <label className="flex flex-col gap-2 text-sm">Periodo
      <input type="month" name="periodo" defaultValue={periodo}
       className="rounded-lg border p-3" required/>
     </label>
     <button className="rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white">
      Consultar historial
     </button>
    </form>
   </section>
   {error?<p role="alert" className="rounded-xl bg-amber-50 p-5 text-amber-900">
    No fue posible consultar las capturas guardadas.
   </p>:<section className="rounded-xl bg-white p-6 shadow-sm">
    <h2 className="text-xl font-bold">Capturas del periodo ({capturas.length})</h2>
    {capturas.length===0?<p className="mt-3 text-slate-600">
     Todavía no hay capturas históricas para este mes.
    </p>:<div className="mt-4 space-y-3">
     {capturas.map(c=><article key={c.id_captura} className="rounded-lg border p-4">
      <div className="flex flex-wrap justify-between gap-3">
       <div>
        <h3 className="font-semibold">{c.etiqueta}</h3>
        <p className="mt-1 text-sm text-slate-500">
         {new Date(c.creado_en).toLocaleString("es-PE",{
          timeZone:"America/Lima",dateStyle:"short",timeStyle:"short",
         })}
        </p>
       </div>
       <span className="text-sm font-semibold text-rose-900">
        {c.cantidad_bloqueos} bloqueos
       </span>
      </div>
      <div className="mt-3 flex flex-wrap gap-4 text-sm font-semibold text-blue-700">
       <Link href={`?periodo=${periodo}&captura=${c.id_captura}`}
        className="underline">Ver diez controles guardados</Link>
       <Link href={`/demo/historial-control-calidad/exportar/${c.id_captura}`}
        className="underline">Descargar CSV histórico</Link>
      </div>
     </article>)}
    </div>}
   </section>}
   {seleccionado&&<section className="rounded-xl bg-white p-6 shadow-sm">
    <h2 className="text-xl font-bold">Resultados: {seleccionado.etiqueta}</h2>
    <p className="mt-3 break-all font-mono text-xs text-slate-600">
     SHA-256: {seleccionado.hash_sha256}
    </p>
    <div className="mt-5 space-y-3">
     {seleccionado.resultados.map(c=><article key={c.codigo}
      className="rounded-lg border p-4">
      <div className="flex flex-wrap justify-between gap-2">
       <h3 className="font-semibold">{c.codigo.replaceAll("_"," ")}</h3>
       <span className={`text-sm font-semibold ${estilos[c.estado]??""}`}>
        {c.estado.replaceAll("_"," ")}
       </span>
      </div>
      <p className="mt-2 text-sm text-slate-600">{c.detalle}</p>
     </article>)}
    </div>
   </section>}
   <p className="text-xs text-slate-600">
    El SHA-256 de esta captura es una huella técnica, no una firma digital
    certificada. Una captura siempre conserva el estado de la simulación,
    incluso cuando los datos operativos cambian.
   </p>
  </div>
 </main>;
}
export default function HistorialControlCalidadPage(props:Props){
 return <Suspense fallback={<main className="p-8">Consultando historial...</main>}>
  <Contenido {...props}/>
 </Suspense>;
}
