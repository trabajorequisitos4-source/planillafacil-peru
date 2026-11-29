import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "../../../lib/supabase/server";
import { cambiarEstadoPeriodo } from "./actions";

type Props={searchParams:Promise<{periodo?:string;estado?:string}>};
type Periodo={id_demo:string;periodo:string;estado:string;cambiado_en:string};
type Resumen={
  dias_programados:number;dias_sin_registro:number;
};
type Incidencia={id_incidencia:string};
type Revision={id_incidencia:string;estado:string};

const nombres:Record<string,string>={
 BORRADOR:"Borrador",EN_REVISION:"En revisión",CERRADO:"Cerrado",
};

async function Contenido({searchParams}:Props) {
 await connection();
 const {periodo:seleccion,estado:alerta}=await searchParams;
 const periodo=seleccion&&/^\d{4}-(0[1-9]|1[0-2])$/.test(seleccion)
   ? seleccion:"2026-11";
 const supabase=await createClient();
 const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user)redirect("/login");

 const {data:demo,error:demoError}=await supabase
   .from("entornos_demo").select("id_demo").eq("id_usuario",user.id).maybeSingle();
 if(demoError)throw new Error("No se pudo consultar el entorno.");
 const {data:activo,error:activoError}=await supabase.rpc("puede_usar_demo");
 if(activoError)throw new Error("No se pudo comprobar la vigencia del demo.");

 const {data:periodos,error:periodosError}=demo?
   await supabase.from("demo_periodos_asistencia")
     .select("id_demo,periodo,estado,cambiado_en")
     .eq("id_demo",demo.id_demo).order("periodo",{ascending:false})
   :{data:[] as Periodo[],error:null};
 if(periodosError)throw new Error("No se pudieron leer los estados mensuales.");
 const registros=(periodos??[]) as Periodo[];
 const actual=registros.find(p=>p.periodo===`${periodo}-01`);

 const [resumen,incidencias,revisiones]=demo && activo===true?await Promise.all([
   supabase.rpc("resumen_asistencia_demo",{p_periodo:`${periodo}-01`}),
   supabase.from("demo_incidencias_asistencia")
     .select("id_incidencia").eq("id_demo",demo.id_demo)
     .gte("fecha",`${periodo}-01`)
     .lt("fecha",new Date(Date.UTC(Number(periodo.slice(0,4)),Number(periodo.slice(5,7)),1))
       .toISOString().slice(0,10)),
   supabase.from("demo_incidencias_revisiones")
     .select("id_incidencia,estado").eq("id_demo",demo.id_demo),
 ]) : [{data:[] as Resumen[],error:null},{data:[] as Incidencia[],error:null},
      {data:[] as Revision[],error:null}];

 if(resumen.error||incidencias.error||revisiones.error){
   throw new Error("No se pudieron consultar los indicadores de revisión.");
 }

 const pendientesJornada=((resumen.data??[]) as Resumen[])
   .reduce((a,r)=>a+Number(r.dias_sin_registro),0);
 const registrosIncidencias=(incidencias.data??[]) as Incidencia[];
 const estados=new Map(((revisiones.data??[]) as Revision[])
   .map(r=>[r.id_incidencia,r.estado]));
 const pendientesRevision=registrosIncidencias
   .filter(i=>estados.get(i.id_incidencia)==="PENDIENTE").length;

 const proxima= !actual?"BORRADOR": actual.estado==="BORRADOR"
   ?"EN_REVISION":actual.estado==="EN_REVISION"?"CERRADO":null;
 const mensajes:Record<string,string>={
   guardado:"El estado del periodo se registró con auditoría.",
   invalido:"El periodo o la transición solicitada no es válido.",
   error:"No se pudo cambiar el estado. Para cerrar un mes deben terminar sus fechas y quedar todas las jornadas e incidencias revisadas.",
 };

 return <main className="min-h-screen bg-slate-100 px-5 py-8 text-slate-900">
  <div className="mx-auto max-w-4xl space-y-6">
   <Link href="/demo/jornadas" className="text-blue-700 underline">Volver a jornadas</Link>
   <header>
    <p className="text-sm font-bold text-blue-700">CONTROL MENSUAL DE ASISTENCIA</p>
    <h1 className="mt-2 text-3xl font-bold">Estados de revisión y cierre</h1>
    <p className="mt-2 text-slate-600">
     El cierre corresponde solo al control de asistencias, no a una planilla
     salarial emitida. No genera descuentos ni modifica sueldos.
    </p>
   </header>
   {alerta&&mensajes[alerta]&&<p role={alerta==="guardado"?"status":"alert"}
     className="rounded-xl bg-blue-50 p-4 text-blue-900">{mensajes[alerta]}</p>}
   <section className="rounded-xl bg-white p-6 shadow-sm">
    <form method="get" className="flex flex-wrap items-end gap-3">
     <label className="flex flex-col gap-2 text-sm">
      Mes
      <input type="month" name="periodo" defaultValue={periodo}
       className="rounded-lg border p-3" required/>
     </label>
     <button type="submit" className="rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white">
      Consultar periodo
     </button>
    </form>
    <div className="mt-5 grid gap-3 sm:grid-cols-3">
     <div className="rounded-lg bg-slate-50 p-4">
      <p className="text-sm text-slate-500">Estado</p>
      <p className="mt-1 text-lg font-bold">{actual?nombres[actual.estado]:"Sin iniciar"}</p>
     </div>
     <div className="rounded-lg bg-slate-50 p-4">
      <p className="text-sm text-slate-500">Jornadas sin registro</p>
      <p className="mt-1 text-lg font-bold">{pendientesJornada}</p>
     </div>
     <div className="rounded-lg bg-slate-50 p-4">
      <p className="text-sm text-slate-500">Incidencias pendientes</p>
      <p className="mt-1 text-lg font-bold">{pendientesRevision}</p>
     </div>
    </div>
    {proxima&&activo===true&&(
     <form action={cambiarEstadoPeriodo} className="mt-5">
      <input type="hidden" name="periodo" value={periodo}/>
      <input type="hidden" name="estado" value={proxima}/>
      <button type="submit"
       className="rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white">
       {proxima==="BORRADOR"?"Iniciar control en borrador":
        proxima==="EN_REVISION"?"Pasar a revisión":"Intentar cerrar periodo"}
      </button>
     </form>
    )}
    {actual?.estado==="EN_REVISION"&&
      <p className="mt-3 text-sm text-amber-900">
       Para cerrar, debe terminar el mes, haber cero jornadas sin registro,
       al menos una jornada programada y ninguna incidencia pendiente de revisión.
      </p>}
    <div className="mt-5 flex flex-wrap gap-4">
     <Link href="/demo/revision-incidencias" className="text-blue-700 underline">
      Revisar incidencias
     </Link>
     <Link href="/demo/calendario-asistencia" className="text-blue-700 underline">
      Consultar calendario
     </Link>
    </div>
   </section>
   <section className="rounded-xl bg-white p-6 shadow-sm">
    <h2 className="text-lg font-bold">Periodos iniciados</h2>
    {!registros.length?<p className="mt-3 text-slate-600">No hay periodos iniciados.</p>:
     <div className="mt-4 space-y-2">{registros.map(p=>
      <div key={p.periodo} className="flex flex-wrap justify-between gap-2 rounded-lg border p-3">
       <span className="font-semibold">{p.periodo.slice(0,7)}</span>
       <span>{nombres[p.estado]??p.estado}</span>
      </div>)}</div>
    }
   </section>
  </div>
 </main>;
}

export default function PeriodosAsistenciaPage(props:Props){
 return <Suspense fallback={<main className="p-8">Cargando control de periodos...</main>}>
  <Contenido {...props}/>
 </Suspense>;
}
