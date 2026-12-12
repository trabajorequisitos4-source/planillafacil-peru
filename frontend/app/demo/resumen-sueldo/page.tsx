import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "../../../lib/supabase/server";

type Props={searchParams:Promise<{periodo?:string}>};
type Fila={
 id_trabajador:string;nombres:string;apellidos:string;
 sueldo_base:number|string;descuento_pension:number|string;
 neto_pension_sin_ajustes:number|string;sistema_pension:string;
 cantidad_ajustes:number;
};
const moneda=new Intl.NumberFormat("es-PE",{style:"currency",currency:"PEN"});
const soles=(n:number)=>moneda.format(n);
function mesLima(){
 const fecha=new Intl.DateTimeFormat("en-US",{timeZone:"America/Lima",
  year:"numeric",month:"2-digit"}).formatToParts(new Date());
 const year=fecha.find(p=>p.type==="year")?.value??"2026";
 const month=fecha.find(p=>p.type==="month")?.value??"11";
 return `${year}-${month}`;
}
async function Contenido({searchParams}:Props){
 await connection();
 const {periodo:mes}=await searchParams;
 const periodo=mes&&/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)?mes:mesLima();
 const supabase=await createClient();
 const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user)redirect("/login");

 const {data,error}=await supabase.rpc("simular_escenario_conceptos_demo",{
  p_periodo:`${periodo}-01`,
 });
 const filas=(data??[]) as Fila[];
 const bruto=filas.reduce((n,f)=>n+Number(f.sueldo_base),0);
 const pension=filas.reduce((n,f)=>n+Number(f.descuento_pension),0);
 const despues=filas.reduce((n,f)=>n+Number(f.neto_pension_sin_ajustes),0);
 const hayHipoteticos=filas.some(f=>f.cantidad_ajustes>0);

 return <main className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900">
  <div className="mx-auto max-w-5xl space-y-6">
   <Link href="/dashboard" className="text-sm font-semibold text-blue-700 underline">
    Volver al inicio
   </Link>
   <header>
    <p className="text-sm font-bold text-blue-700">PLANILLAFÁCIL · RESULTADOS DE PRÁCTICA</p>
    <h1 className="mt-2 text-3xl font-bold">¿Cuánto resulta después de ONP o AFP?</h1>
    <p className="mt-2 text-slate-600">
     Consulta los sueldos de práctica sin mezclar descuentos pendientes ni
     ajustes hipotéticos. Esto no es el dinero definitivo que se paga.
    </p>
   </header>

   <section className="rounded-2xl bg-white p-5 shadow-sm">
    <form method="get" className="flex flex-wrap items-end gap-3">
     <label htmlFor="periodo" className="flex flex-col gap-2 text-sm font-semibold">
      Mes
      <input id="periodo" type="month" name="periodo" defaultValue={periodo}
       className="rounded-xl border p-3" required/>
     </label>
     <button className="rounded-xl bg-blue-700 px-5 py-3 font-semibold text-white">
      Ver resultados
     </button>
    </form>
   </section>

   {error?<section role="alert" className="rounded-2xl border border-amber-200 bg-white p-6">
    <h2 className="text-xl font-bold">Este mes todavía no se puede simular</h2>
    <p className="mt-2 text-slate-600">
     Puede faltar una tasa ONP/AFP aprobada, un dato del trabajador o un
     periodo con parámetros aplicables. No mostramos importes incompletos.
    </p>
    <Link href={`/demo/control-calidad?periodo=${periodo}`}
     className="mt-4 inline-block font-semibold text-blue-700 underline">
     Ver qué falta
    </Link>
   </section>:filas.length===0?<section className="rounded-2xl bg-white p-6">
    <h2 className="text-xl font-bold">No hay trabajadores para este mes</h2>
    <p className="mt-2 text-slate-600">Registra personal para empezar a practicar.</p>
    <Link href="/demo/trabajadores" className="mt-4 inline-block font-semibold text-blue-700 underline">
     Ir a Mi personal
    </Link>
   </section>:<>
    <section className="grid gap-3 sm:grid-cols-3">
     <div className="rounded-2xl bg-white p-5 shadow-sm">
      <p className="text-sm text-slate-600">Sueldos antes de descuentos</p>
      <p className="mt-2 text-2xl font-bold">{soles(bruto)}</p>
     </div>
     <div className="rounded-2xl bg-white p-5 shadow-sm">
      <p className="text-sm text-slate-600">Descuentos ONP/AFP</p>
      <p className="mt-2 text-2xl font-bold">{soles(pension)}</p>
     </div>
     <div className="rounded-2xl border border-blue-200 bg-blue-50 p-5">
      <p className="text-sm text-blue-800">Queda después de pensiones</p>
      <p className="mt-2 text-2xl font-bold text-blue-950">{soles(despues)}</p>
     </div>
    </section>
    <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950">
     <h2 className="font-bold">Faltan cálculos para conocer el pago verdadero</h2>
     <p className="mt-2">
      Todavía no están calculados ni validados la renta de quinta categoría,
      ausencias, beneficios sociales y las demás reglas aplicables.
      EsSalud es un costo de la empresa y no se descuenta del sueldo.
     </p>
     {hayHipoteticos&&<p className="mt-2 font-semibold">
      También existen ajustes de práctica, pero no los hemos incluido
      en estos resultados.
     </p>}
    </section>
    <section className="space-y-3">
     <h2 className="text-xl font-bold">Por trabajador ({filas.length})</h2>
     {filas.map(f=><article key={f.id_trabajador}
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
       <h3 className="text-lg font-bold">{f.nombres} {f.apellidos}</h3>
       <span className="text-sm text-slate-600">Pensión: {f.sistema_pension}</span>
      </div>
      <dl className="mt-4 grid gap-3 sm:grid-cols-3">
       <div><dt className="text-xs text-slate-500">Sueldo mensual</dt>
        <dd className="mt-1 font-semibold">{soles(Number(f.sueldo_base))}</dd></div>
       <div><dt className="text-xs text-slate-500">Descuento ONP/AFP</dt>
        <dd className="mt-1 font-semibold">{soles(Number(f.descuento_pension))}</dd></div>
       <div><dt className="text-xs text-blue-700">Después de pensiones</dt>
        <dd className="mt-1 font-bold text-blue-900">{soles(Number(f.neto_pension_sin_ajustes))}</dd></div>
      </dl>
     </article>)}
    </section>
   </>}
   <div className="flex flex-wrap gap-4 text-sm font-semibold text-blue-700">
    <Link href={`/demo/preparar-planilla?periodo=${periodo}&paso=3`} className="underline">
     ¿Qué falta validar?
    </Link>
    <Link href="/demo/planillas" className="underline">
     Historial de simulaciones guardadas
    </Link>
   </div>
  </div>
 </main>;
}
export default function ResumenSueldosPage(props:Props){
 return <Suspense fallback={<main className="p-8">Calculando resultados de práctica...</main>}>
  <Contenido {...props}/>
 </Suspense>;
}
