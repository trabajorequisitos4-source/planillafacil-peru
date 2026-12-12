import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "../../../lib/supabase/server";
import { guardarControlCalidad } from "./actions";

type Props={searchParams:Promise<{periodo?:string;estado?:string}>};
type Control={
 codigo:string;grupo:string;estado:string;valor:number;detalle:string;bloquea_emision:boolean;
};
const titulos:Record<string,string>={
 TRABAJADORES:"Trabajadores elegibles",
 PENSIONES:"Parámetros de pensiones ONP/AFP",
 DIAS_SIN_REGISTRO:"Días programados sin registro",
 REVISIONES_PENDIENTES:"Incidencias por revisar",
 FUERA_DE_JORNADA:"Registros fuera de la jornada",
 CIERRE_ASISTENCIA:"Cierre del periodo de asistencia",
 AJUSTES_EDUCATIVOS:"Ajustes hipotéticos activos",
 COBERTURA_DOCUMENTAL:"Cobertura de evidencias normativas",
 REGLAS_LABORALES:"Reglas legales de remuneraciones",
 EMISION_INTEGRAL:"Emisión integral de nómina",
};
const enlaces:Record<string,{href:string;texto:string}>={
 TRABAJADORES:{href:"/demo/trabajadores",texto:"Consultar trabajadores"},
 PENSIONES:{href:"/demo/pensiones",texto:"Consultar tasas"},
 DIAS_SIN_REGISTRO:{href:"/demo/calendario-asistencia",texto:"Ver calendario"},
 REVISIONES_PENDIENTES:{href:"/demo/revision-incidencias",texto:"Revisar incidencias"},
 FUERA_DE_JORNADA:{href:"/demo/asistencias",texto:"Consultar incidencias"},
 CIERRE_ASISTENCIA:{href:"/demo/periodos-asistencia",texto:"Ver cierre mensual"},
 AJUSTES_EDUCATIVOS:{href:"/demo/escenarios-planilla",texto:"Ver escenarios"},
 COBERTURA_DOCUMENTAL:{href:"/demo/cobertura-normativa",texto:"Ver cobertura"},
 REGLAS_LABORALES:{href:"/demo/conceptos-laborales",texto:"Ver matriz legal"},
 EMISION_INTEGRAL:{href:"/demo/diagnostico-planilla",texto:"Ver diagnóstico"},
};
const estilos:Record<string,string>={
 CORRECTO:"bg-emerald-100 text-emerald-900",
 BLOQUEADO:"bg-rose-100 text-rose-900",
 REQUIERE_REVISION:"bg-amber-100 text-amber-900",
 INFORMATIVO:"bg-slate-100 text-slate-700",
};
const grupos=["DATOS","CALCULO","ASISTENCIA","ESCENARIOS","NORMATIVA","NOMINA"];

async function Contenido({searchParams}:Props){
 await connection();
 const {periodo:param,estado}=await searchParams;
 const periodo=param&&/^\d{4}-(0[1-9]|1[0-2])$/.test(param)?param:"2026-11";
 const supabase=await createClient();
 const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user)redirect("/login");

 const {data,error}=await supabase.rpc("control_calidad_planilla_demo",{
  p_periodo:`${periodo}-01`,
 });
 const controles=(data??[]) as Control[];
 const bloqueantes=controles.filter(c=>c.bloquea_emision).length;
 const correctos=controles.filter(c=>c.estado==="CORRECTO").length;
 const pendientes=controles.filter(c=>c.estado==="REQUIERE_REVISION").length;

 return <main className="min-h-screen bg-slate-100 px-5 py-8 text-slate-900">
  <div className="mx-auto max-w-6xl space-y-6">
   <Link href="/demo/planillas" className="text-blue-700 underline">
    Volver a planillas
   </Link>
   <header>
    <p className="text-sm font-bold text-blue-700">CONTROL DE CALIDAD · ENTORNO DE DEMOSTRACIÓN</p>
    <h1 className="mt-2 text-3xl font-bold">Revisión integral antes del cálculo</h1>
    <p className="mt-2 text-slate-600">
     Diez controles de calidad de información. Distingue problemas técnicos,
     incidencias de asistencia y reglas legales aún no aprobadas. Este panel
     no genera pagos ni boletas.
    </p>
   </header>

   <section className="rounded-xl bg-white p-5 shadow-sm">
    <form method="get" className="flex flex-wrap items-end gap-3">
     <label className="flex flex-col gap-2 text-sm">Periodo
      <input name="periodo" type="month" defaultValue={periodo}
       required className="rounded-lg border p-3"/>
     </label>
     <button type="submit" className="rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white">
      Ejecutar diagnóstico
     </button>
    </form>
    <div className="mt-5 flex flex-wrap gap-5 text-sm font-semibold text-blue-700">
     <Link href={`/demo/control-calidad/exportar?periodo=${periodo}`} className="underline">
      Exportar diagnóstico CSV
     </Link>
     <Link href={`/demo/diagnostico-planilla?periodo=${periodo}`} className="underline">
      Ver diagnóstico general
     </Link>
    </div>
   </section>

   {estado==="error"&&<p role="alert" className="rounded-xl bg-amber-50 p-5 text-amber-900">No se pudo guardar la captura. Revisa tu demostración y el límite por mes.</p>}
   {estado==="datos_invalidos"&&<p role="alert" className="rounded-xl bg-amber-50 p-5 text-amber-900">Escribe una etiqueta válida de 3 a 120 caracteres.</p>}

   {error?<p role="alert" className="rounded-xl bg-amber-50 p-5 text-amber-900">
    No fue posible ejecutar los controles. Comprueba que la demostración esté activa.
   </p>:<>
    <section className="rounded-xl border border-blue-200 bg-white p-5 shadow-sm">
     <h2 className="text-lg font-bold">Guardar esta revisión para compararla después</h2>
     <p className="mt-2 text-sm text-slate-600">
      La captura almacena el resultado de estos diez controles, con fecha,
      responsable y una huella SHA-256. No es una planilla oficial.
     </p>
     <form action={guardarControlCalidad} className="mt-4 flex flex-wrap items-end gap-3">
      <input type="hidden" name="periodo" value={periodo}/>
      <label className="flex min-w-[220px] flex-1 flex-col gap-2 text-sm">
       Etiqueta del control
       <input name="etiqueta" required minLength={3} maxLength={120}
        defaultValue={`Control mensual ${periodo}`}
        className="rounded-lg border p-3"/>
      </label>
      <button className="rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white">
       Guardar captura
      </button>
     </form>
     <Link href={`/demo/historial-control-calidad?periodo=${periodo}`}
      className="mt-3 inline-block text-sm font-semibold text-blue-700 underline">
      Ver capturas históricas
     </Link>
    </section>

    <div className="grid gap-3 sm:grid-cols-3">
     {([
      ["Controles correctos",correctos],
      ["Necesitan revisión",pendientes],
      ["Condiciones bloqueantes",bloqueantes],
     ] as [string,number][]).map(([label,n])=>
      <div key={label} className="rounded-xl bg-white p-5 shadow-sm">
       <p className="text-sm text-slate-600">{label}</p>
       <p className="mt-2 text-2xl font-bold">{n}</p>
      </div>
     )}
    </div>

    <section className="rounded-xl border border-rose-200 bg-white p-5">
     <h2 className="text-xl font-bold text-rose-900">No apto para nómina legal completa</h2>
     <p className="mt-2 text-sm text-slate-700">
      Las simulaciones ONP/AFP existentes no incluyen todos los conceptos,
      obligaciones tributarias ni beneficios laborales exigidos para una
      planilla real. Aunque una revisión obtuviese cero alertas documentales,
      el motor de emisión integral permanece deshabilitado.
     </p>
    </section>

    {grupos.map(grupo=>{
     const lista=controles.filter(c=>c.grupo===grupo);
     if(lista.length===0)return null;
     return <section key={grupo} className="rounded-xl bg-white p-6 shadow-sm">
      <h2 className="text-xl font-bold">{grupo.replaceAll("_"," ")}</h2>
      <div className="mt-4 space-y-3">
       {lista.map(c=>
        <article key={c.codigo} className="rounded-lg border p-4">
         <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
           <h3 className="font-semibold">{titulos[c.codigo]??c.codigo}</h3>
           <p className="mt-1 text-sm text-slate-600">{c.detalle}</p>
          </div>
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${estilos[c.estado]??"bg-slate-100"}`}>
           {c.estado.replaceAll("_"," ")}
          </span>
         </div>
         {enlaces[c.codigo]&&<Link
          href={`${enlaces[c.codigo].href}?periodo=${periodo}`}
          className="mt-3 inline-block text-sm font-semibold text-blue-700 underline">
          {enlaces[c.codigo].texto}
         </Link>}
        </article>
       )}
      </div>
     </section>;
    })}
   </>}
   <p className="text-xs text-slate-600">
    Los periodos futuros muestran información programada que aún no debe
    confundirse con ausencias efectivas. Este informe solo orienta la revisión
    y no permite descuentos automáticos.
   </p>
  </div>
 </main>;
}
export default function ControlCalidadPage(props:Props){
 return <Suspense fallback={<main className="p-8">Comprobando datos...</main>}>
  <Contenido {...props}/>
 </Suspense>;
}
