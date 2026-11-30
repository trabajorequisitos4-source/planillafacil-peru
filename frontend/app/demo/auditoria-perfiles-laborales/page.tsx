import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "../../../lib/supabase/server";
type Evento={
 id_evento:number;id_trabajador:string;evento:string;
 valores_previos:Record<string,unknown>|null;
 valores_nuevos:Record<string,unknown>;
 actor:string;fecha:string;
};
async function Contenido(){
 await connection();
 const supabase=await createClient();
 const {data:{user},error}=await supabase.auth.getUser();
 if(error||!user)redirect("/login");
 const {data:demo,error:demoError}=await supabase.from("entornos_demo")
 .select("id_demo").eq("id_usuario",user.id).maybeSingle();
 if(demoError)throw new Error("No se pudo obtener el entorno.");
 const [resultados,trabajadores]=demo?await Promise.all([
  supabase.from("demo_perfiles_regimen_auditoria")
   .select("id_evento,id_trabajador,evento,valores_previos,valores_nuevos,actor,fecha")
   .eq("id_demo",demo.id_demo).order("fecha",{ascending:false}).limit(100),
  supabase.from("demo_trabajadores")
   .select("id_trabajador,nombres,apellidos").eq("id_demo",demo.id_demo),
 ]):[{data:[] as Evento[],error:null},{data:[],error:null}];
 if(resultados.error||trabajadores.error)throw new Error("No se pudo consultar el historial.");
 const nombre=new Map((trabajadores.data??[]).map(t=>[
  t.id_trabajador,`${t.nombres} ${t.apellidos}`,
 ]));
 return <main className="min-h-screen bg-slate-100 px-5 py-8 text-slate-900">
  <div className="mx-auto max-w-5xl space-y-6">
   <Link href="/demo/motor-laboral" className="text-blue-700 underline">
    Volver al motor laboral
   </Link>
   <header>
    <p className="text-sm font-bold text-blue-700">TRAZABILIDAD DEL RÉGIMEN LABORAL</p>
    <h1 className="mt-2 text-3xl font-bold">Historial de perfiles laborales</h1>
    <p className="mt-2 text-slate-600">
     Muestra quién declaró o modificó los regímenes usados en simulaciones.
     Ningún perfil de esta fase está validado para emitir pagos.
    </p>
   </header>
   <section className="rounded-xl bg-white p-6 shadow-sm">
    <h2 className="text-lg font-bold">Últimos 100 cambios</h2>
    {(resultados.data??[]).length===0?<p className="mt-3 text-sm text-slate-600">
     Todavía no hay modificaciones registradas.
    </p>:<div className="mt-4 space-y-3">
     {((resultados.data??[]) as Evento[]).map(e=>
      <article key={e.id_evento} className="rounded-lg border p-4">
       <div className="flex flex-wrap justify-between gap-3">
        <h3 className="font-semibold">{nombre.get(e.id_trabajador)??"Trabajador"}</h3>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold">
         {e.evento}
        </span>
       </div>
       <p className="mt-2 text-sm">
        {String(e.valores_previos?.regimen??"Sin régimen anterior")} →
        <strong> {String(e.valores_nuevos.regimen??"No registrado")}</strong>
       </p>
       <p className="mt-2 text-xs text-slate-500">
        {new Date(e.fecha).toLocaleString("es-PE",{
         timeZone:"America/Lima",dateStyle:"short",timeStyle:"short",
        })} · Cuenta {e.actor}
       </p>
      </article>
     )}
    </div>}
   </section>
   <p className="text-xs text-slate-600">
    Una declaración de régimen y su historial no acreditan inscripción REMYPE,
    contrato o derechos adquiridos. Se requiere validación laboral independiente.
   </p>
  </div>
 </main>;
}
export default function AuditoriaPerfilLaboralPage(){
 return <Suspense fallback={<main className="p-8">Cargando historial...</main>}>
  <Contenido/>
 </Suspense>;
}
