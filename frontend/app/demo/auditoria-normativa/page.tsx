import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "../../../lib/supabase/server";

type Evento={
 id_evento:number;id_expediente:string|null;
 accion:string;actor:string;detalle:string;instante:string;
};
async function Contenido(){
 await connection();
 const supabase=await createClient();
 const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user)redirect("/login");
 const {data:demo,error:demoError}=await supabase.from("entornos_demo")
  .select("id_demo").eq("id_usuario",user.id).maybeSingle();
 if(demoError)throw new Error("Error al consultar la demostración.");
 const {data,error}=demo?await supabase.from("demo_normativa_auditoria")
  .select("id_evento,id_expediente,accion,actor,detalle,instante")
  .eq("id_demo",demo.id_demo).order("instante",{ascending:false}).limit(200)
  :{data:[] as Evento[],error:null};
 if(error)throw new Error("No se pudo consultar la auditoría normativa.");
 const eventos=(data??[]) as Evento[];

 return <main className="min-h-screen bg-slate-100 px-5 py-8 text-slate-900">
  <div className="mx-auto max-w-5xl space-y-6">
   <Link href="/demo/revision-normativa" className="text-blue-700 underline">
    Volver a la revisión normativa
   </Link>
   <header>
    <p className="text-sm font-semibold text-blue-700">TRAZABILIDAD DE FUENTES</p>
    <h1 className="mt-2 text-3xl font-bold">Auditoría de expedientes normativos</h1>
    <p className="mt-2 text-slate-600">
     Registra invitaciones, aceptación, revocación, presentación de evidencias
     y decisiones. Solo puede verla el propietario de la demostración.
    </p>
   </header>
   <section className="rounded-xl bg-white p-6 shadow-sm">
    <h2 className="text-lg font-bold">Últimos {eventos.length} eventos</h2>
    {eventos.length===0?<p className="mt-3 text-slate-600">
     Aún no hay eventos documentales registrados.
    </p>:<div className="mt-4 overflow-x-auto">
     <table className="w-full min-w-[700px] text-left text-sm">
      <thead className="bg-slate-50">
       <tr><th className="p-3">Fecha</th>
       <th className="p-3">Acción</th>
       <th className="p-3">Cuenta responsable</th>
       <th className="p-3">Comentario</th></tr>
      </thead>
      <tbody>{eventos.map(e=><tr key={e.id_evento} className="border-t">
       <td className="p-3">{new Date(e.instante).toLocaleString("es-PE",{
        timeZone:"America/Lima",dateStyle:"short",timeStyle:"short",
       })}</td>
       <td className="p-3 font-semibold">{e.accion.replaceAll("_"," ")}</td>
       <td className="p-3 font-mono text-xs">{e.actor}</td>
       <td className="p-3">{e.detalle||"Sin comentario"}</td>
      </tr>)}</tbody>
     </table>
    </div>}
   </section>
   <p className="text-xs text-slate-600">
    Las decisiones documentales no son un dictamen jurídico, no asignan
    porcentajes y no autorizan liquidaciones salariales.
   </p>
  </div>
 </main>;
}
export default function AuditoriaNormativaPage(){
 return <Suspense fallback={<main className="p-8">Cargando auditoría...</main>}>
  <Contenido/>
 </Suspense>;
}
