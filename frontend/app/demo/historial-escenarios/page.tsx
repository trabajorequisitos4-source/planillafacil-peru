import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "../../../lib/supabase/server";

type Props={searchParams:Promise<{periodo?:string;captura?:string;estado?:string}>};
type Captura={
 id_captura:string;periodo:string;etiqueta:string;trabajadores:number;
 total_sueldos:number|string;total_pensiones:number|string;
 total_ingresos_referenciales:number|string;total_reducciones_referenciales:number|string;
 total_neto_referencial:number|string;requiere_revision:boolean;
 digest_sha256:string;creado_en:string;detalles:Record<string,unknown>[];
};
type Ajuste={
 id_ajuste:string;id_trabajador:string;codigo:string;importe:number|string;
 activo:boolean;nota:string;registrado_en:string;
};
type Evento={
 id_evento:number;id_ajuste:string;operacion:string;instante:string;
};
const money=new Intl.NumberFormat("es-PE",{style:"currency",currency:"PEN"});
const soles=(n:number|string)=>money.format(Number(n));
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function Contenido({searchParams}:Props){
 await connection();
 const {periodo:mesParam,captura:idParam,estado}=await searchParams;
 const periodo=mesParam&&/^\d{4}-(0[1-9]|1[0-2])$/.test(mesParam)?mesParam:"2026-11";
 const supabase=await createClient();
 const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user)redirect("/login");
 const {data:demo,error:demoError}=await supabase.from("entornos_demo")
  .select("id_demo").eq("id_usuario",user.id).maybeSingle();
 if(demoError)throw new Error("No se pudo consultar la demostración.");

 const [snapshots,ajustes,eventos,personas]=demo?await Promise.all([
  supabase.from("demo_escenarios_capturas")
   .select("id_captura,periodo,etiqueta,trabajadores,total_sueldos,total_pensiones,total_ingresos_referenciales,total_reducciones_referenciales,total_neto_referencial,requiere_revision,digest_sha256,creado_en,detalles")
   .eq("id_demo",demo.id_demo).eq("periodo",`${periodo}-01`)
   .order("creado_en",{ascending:false}).limit(20),
  supabase.from("demo_ajustes_simulacion")
   .select("id_ajuste,id_trabajador,codigo,importe,activo,nota,registrado_en")
   .eq("id_demo",demo.id_demo).eq("periodo",`${periodo}-01`)
   .order("registrado_en",{ascending:false}).limit(200),
  supabase.from("demo_ajustes_simulacion_auditoria")
   .select("id_evento,id_ajuste,operacion,instante")
   .eq("id_demo",demo.id_demo).order("instante",{ascending:false}).limit(500),
  supabase.from("demo_trabajadores")
   .select("id_trabajador,nombres,apellidos").eq("id_demo",demo.id_demo),
 ]):[
  {data:[],error:null},{data:[],error:null},
  {data:[],error:null},{data:[],error:null},
 ];
 if(snapshots.error||ajustes.error||eventos.error||personas.error)
  throw new Error("No se pudo consultar el historial del escenario.");

 const capturas=(snapshots.data??[]) as Captura[];
 const seleccionado=capturas.find(s=>s.id_captura===idParam && UUID.test(idParam??""));
 const filas=(ajustes.data??[]) as Ajuste[];
 const idx=new Map(filas.map(a=>[a.id_ajuste,a]));
 const nombres=new Map((personas.data??[]).map(p=>[
  p.id_trabajador,`${p.nombres} ${p.apellidos}`,
 ]));
 const ids=new Set(filas.map(a=>a.id_ajuste));
 const historia=((eventos.data??[]) as Evento[]).filter(e=>ids.has(e.id_ajuste));

 return <main className="min-h-screen bg-slate-100 px-5 py-8 text-slate-900">
  <div className="mx-auto max-w-5xl space-y-6">
   <Link href={`/demo/escenarios-planilla?periodo=${periodo}`}
    className="text-brand underline">Volver al simulador</Link>
   <header>
    <p className="text-sm font-semibold text-brand">TRAZABILIDAD · SIMULACIÓN</p>
    <h1 className="mt-2 text-3xl font-bold">Historial de escenarios</h1>
    <p className="mt-2 text-slate-600">
     Compara las capturas guardadas y consulta los ajustes que se activaron o
     desactivaron. Las capturas son inmutables, pero no son planillas oficiales.
    </p>
   </header>
   {estado==="captura_guardada"&&<p role="status"
    className="rounded-lg bg-indigo-50 p-4 text-indigo-900">
    Captura de simulación guardada sin alterar las planillas históricas.
   </p>}
   <section className="rounded-xl bg-surface p-5 shadow-sm">
    <form method="get" className="flex flex-wrap items-end gap-3">
     <label className="flex flex-col gap-2 text-sm">
      Periodo
      <input type="month" name="periodo" defaultValue={periodo}
       required className="rounded-lg border p-3"/>
     </label>
     <button className="rounded-lg bg-brand px-5 py-3 font-semibold text-white">
      Consultar
     </button>
    </form>
   </section>

   <section className="rounded-xl bg-surface p-6 shadow-sm">
    <h2 className="text-xl font-bold">Capturas guardadas ({capturas.length})</h2>
    {capturas.length===0?<p className="mt-3 text-slate-600">
     No hay capturas guardadas para este mes.
    </p>:<div className="mt-4 space-y-3">{capturas.map(s=>
     <article key={s.id_captura} className="rounded-lg border p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
       <div>
        <h3 className="font-semibold">{s.etiqueta}</h3>
        <p className="mt-1 text-xs text-slate-500">
         {new Date(s.creado_en).toLocaleString("es-PE",{
          timeZone:"America/Lima",dateStyle:"short",timeStyle:"short",
         })} · {s.trabajadores} trabajadores
        </p>
       </div>
       <span className="font-bold">{soles(s.total_neto_referencial)}</span>
      </div>
      <p className="mt-2 text-sm text-slate-600">
       Sueldos {soles(s.total_sueldos)} · Pensión {soles(s.total_pensiones)} ·
       Ingresos hipotéticos {soles(s.total_ingresos_referenciales)} ·
       Reducciones hipotéticas {soles(s.total_reducciones_referenciales)}
      </p>
      {s.requiere_revision&&<p className="mt-2 text-xs font-bold text-amber-800">
       La captura contiene ajustes que requieren revisión.
      </p>}
      <div className="mt-3 flex flex-wrap gap-4 text-sm font-semibold text-brand">
       <Link href={`?periodo=${periodo}&captura=${s.id_captura}`} className="underline">
        {seleccionado?.id_captura===s.id_captura?"Detalles mostrados":"Ver desglose guardado"}
       </Link>
       <Link href={`/demo/historial-escenarios/exportar/${s.id_captura}`}
        className="underline">
        Exportar esta captura CSV
       </Link>
      </div>
     </article>)}</div>}
   </section>

   {seleccionado&&<section className="rounded-xl bg-surface p-6 shadow-sm">
    <h2 className="text-xl font-bold">Detalle inmutable: {seleccionado.etiqueta}</h2>
    <p className="mt-2 break-all font-mono text-xs text-slate-600">
     SHA-256 del contenido: {seleccionado.digest_sha256}
    </p>
    <div className="mt-4 overflow-x-auto">
     <table className="w-full min-w-[700px] text-left text-sm">
      <thead className="bg-slate-50">
       <tr><th className="p-3">Trabajador</th>
        <th className="p-3 text-right">Sueldo</th>
        <th className="p-3 text-right">Pensión</th>
        <th className="p-3 text-right">Ajustes +</th>
        <th className="p-3 text-right">Ajustes −</th>
        <th className="p-3 text-right">Neto</th></tr>
      </thead>
      <tbody>{seleccionado.detalles.map((v,i)=>
       <tr key={String(v.id_trabajador??i)} className="border-t">
        <td className="p-3">{String(v.nombres??"")} {String(v.apellidos??"")}</td>
        <td className="p-3 text-right">{soles(String(v.sueldo_base??0))}</td>
        <td className="p-3 text-right">{soles(String(v.descuento_pension??0))}</td>
        <td className="p-3 text-right">{soles(String(v.ingresos_referenciales??0))}</td>
        <td className="p-3 text-right">{soles(String(v.descuentos_referenciales??0))}</td>
        <td className="p-3 text-right font-semibold">{soles(String(v.neto_escenario??0))}</td>
       </tr>)}</tbody>
     </table>
    </div>
   </section>}

   <section className="rounded-xl bg-surface p-6 shadow-sm">
    <h2 className="text-xl font-bold">Historial de ajustes del periodo</h2>
    {filas.length===0?<p className="mt-3 text-slate-600">
     Aún no existen ajustes para este periodo.
    </p>:<div className="mt-4 space-y-2">{filas.map(a=>
     <div key={a.id_ajuste} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 text-sm">
      <div>
       <p className="font-semibold">{nombres.get(a.id_trabajador)??"Trabajador no disponible"}</p>
       <p className="text-xs text-slate-600">
        {a.codigo} · {a.nota||"Sin nota"}
       </p>
      </div>
      <div className="text-right">
       <p className="font-bold">{soles(a.importe)}</p>
       <p className="text-xs text-slate-600">{a.activo?"Activo":"Desactivado (conservado)"}</p>
      </div>
     </div>)}</div>}
   </section>

   <section className="rounded-xl bg-surface p-6 shadow-sm">
    <h2 className="text-xl font-bold">Eventos de auditoría ({historia.length})</h2>
    {historia.length===0?<p className="mt-3 text-slate-600">
     No hay eventos para los ajustes consultados.
    </p>:<div className="mt-4 space-y-2">{historia.map(e=>{
     const a=idx.get(e.id_ajuste);
     return <div key={e.id_evento} className="rounded-lg border p-3 text-sm">
      <p className="font-semibold">{e.operacion} · {a?.codigo??"Ajuste"}</p>
      <p className="mt-1 text-xs text-slate-600">
       {new Date(e.instante).toLocaleString("es-PE",{
        timeZone:"America/Lima",dateStyle:"short",timeStyle:"short",
       })}
      </p>
     </div>;
    })}</div>}
   </section>
   <p className="text-xs text-slate-600">
    La huella SHA-256 identifica el contenido guardado y no constituye una firma digital,
    autorización contable o constancia laboral.
   </p>
  </div>
 </main>;
}

export default function HistorialEscenariosPage(props:Props){
 return <Suspense fallback={<main className="p-8">Cargando historial...</main>}>
  <Contenido {...props}/>
 </Suspense>;
}
