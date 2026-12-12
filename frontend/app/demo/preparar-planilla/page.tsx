import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "../../../lib/supabase/server";

type Props={searchParams:Promise<{paso?:string;periodo?:string}>};
type Trabajador={
 id_trabajador:string;nombres:string;apellidos:string;
 sueldo:number|string;sistema_pension:string;
};
type Brecha={
 id_trabajador:string;trabajador:string;tema:string;
 estado:string;explicacion:string;siguiente_paso:string;
 listo_para_pago:boolean;
};
type Control={
 codigo:string;estado:string;detalle:string;valor:number;bloquea_emision:boolean;
};
const temas=[
 ["REGIMEN","Régimen de contratación"],
 ["ESSALUD","Seguro de salud (empleador)"],
 ["RENTA_QUINTA","Impuesto de quinta categoría"],
 ["ASIGNACION_FAMILIAR","Asignación familiar"],
 ["HORAS_EXTRA_NOCTURNAS","Horas extras y trabajo nocturno"],
 ["TARDANZAS_LICENCIAS","Tardanzas, ausencias y permisos"],
 ["CTS","CTS"],
 ["GRATIFICACIONES","Gratificaciones"],
 ["VACACIONES","Vacaciones"],
 ["CESE","Liquidación al finalizar el contrato"],
] as const;
const pasos=[
 {n:1,titulo:"Revisa tu personal",descripcion:"Comprueba que estén todas las personas."},
 {n:2,titulo:"Revisa las asistencias",descripcion:"Identifica lo que falta revisar."},
 {n:3,titulo:"Comprueba los cálculos",descripcion:"Mira qué datos legales faltan."},
 {n:4,titulo:"Consulta el resultado",descripcion:"Abre la simulación, sin pagar todavía."},
] as const;
const moneda=new Intl.NumberFormat("es-PE",{style:"currency",currency:"PEN"});
function mesActualLima(){
 const parts=new Intl.DateTimeFormat("en-US",{
  timeZone:"America/Lima",year:"numeric",month:"2-digit",
 }).formatToParts(new Date());
 const y=parts.find(x=>x.type==="year")?.value??"2026";
 const m=parts.find(x=>x.type==="month")?.value??"11";
 return `${y}-${m}`;
}
async function Contenido({searchParams}:Props){
 await connection();
 const query=await searchParams;
 const paso=["1","2","3","4"].includes(query.paso??"")?
  Number(query.paso):1;
 const periodo=/^\d{4}-(0[1-9]|1[0-2])$/.test(query.periodo??"")?
  query.periodo!:mesActualLima();
 const supabase=await createClient();
 const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user)redirect("/login");
 const {data:demo,error:demoError}=await supabase.from("entornos_demo")
  .select("id_demo").eq("id_usuario",user.id).maybeSingle();
 if(demoError)throw new Error("No se pudo comprobar la demostración.");
 const trabajadoresResultado=demo?await supabase.from("demo_trabajadores")
  .select("id_trabajador,nombres,apellidos,sueldo,sistema_pension")
  .eq("id_demo",demo.id_demo).order("apellidos"):{data:[] as Trabajador[],error:null};
 if(trabajadoresResultado.error)throw new Error("No se pudo cargar tu personal.");
 const trabajadores=(trabajadoresResultado.data??[]) as Trabajador[];
 const [resultadoBrechas,resultadoControl]=demo?await Promise.all([
  supabase.rpc("brechas_motor_laboral_demo",{p_periodo:`${periodo}-01`,p_id_trabajador:null}),
  supabase.rpc("control_calidad_planilla_demo",{p_periodo:`${periodo}-01`}),
 ]):[
  {data:[] as Brecha[],error:null},
  {data:[] as Control[],error:null},
 ];
 const brechas=(resultadoBrechas.data??[]) as Brecha[];
 const controles=(resultadoControl.data??[]) as Control[];
 const controlPorCodigo=new Map(controles.map(c=>[c.codigo,c]));
 const conPension=trabajadores.filter(t=>t.sistema_pension!=="SIN_ASIGNAR").length;
 const bloqueos=controles.filter(c=>c.bloquea_emision).length;
 const hrefPaso=(n:number)=>`/demo/preparar-planilla?periodo=${periodo}&paso=${n}`;
 return <main className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900">
  <div className="mx-auto max-w-5xl space-y-6">
   <Link href="/dashboard" className="text-sm font-semibold text-blue-700 underline">
    Volver al inicio
   </Link>
   <header>
    <p className="text-sm font-bold text-blue-700">ASISTENTE GUIADO · DEMOSTRACIÓN</p>
    <h1 className="mt-2 text-3xl font-bold">Prepara tu planilla, paso a paso</h1>
    <p className="mt-2 text-slate-600">
     Te mostraremos solo lo necesario en cada paso. Aquí no se pagan sueldos
     ni se envían declaraciones.
    </p>
   </header>
   <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
    Esta aplicación sigue siendo una demostración educativa.
    Ninguna simulación constituye una planilla laboral validada.
   </div>
   <section className="rounded-2xl bg-white p-5 shadow-sm">
    <form method="get" className="flex flex-wrap items-end gap-3">
     <label htmlFor="periodo" className="flex flex-col gap-2 text-sm font-semibold">
      ¿De qué mes quieres revisar la planilla?
      <input id="periodo" type="month" name="periodo" defaultValue={periodo}
       required className="rounded-xl border border-slate-300 p-3"/>
     </label>
     <input type="hidden" name="paso" value={paso}/>
     <button className="rounded-xl bg-blue-700 px-5 py-3 font-semibold text-white">
      Cambiar mes
     </button>
    </form>
    <nav aria-label="Pasos de preparación" className="mt-5 grid gap-2 sm:grid-cols-4">
     {pasos.map(p=><Link key={p.n} href={hrefPaso(p.n)}
      aria-current={paso===p.n?"step":undefined}
      className={`rounded-xl border p-3 text-sm transition focus-visible:outline-2 focus-visible:outline-blue-700 ${paso===p.n?
       "border-blue-600 bg-blue-50 font-semibold text-blue-900":
       "border-slate-200 text-slate-700 hover:bg-slate-50"}`}>
      <span className="block text-xs">Paso {p.n} de 4</span>
      <span className="mt-1 block">{p.titulo}</span>
     </Link>)}
    </nav>
    <p className="mt-4 text-sm text-slate-600">{pasos[paso-1].descripcion}</p>
   </section>
   {!demo?<section className="rounded-2xl bg-white p-6 shadow-sm">
    <h2 className="text-xl font-bold">Primero activa tu demostración</h2>
    <p className="mt-2 text-slate-600">Desde el inicio puedes activar un entorno con datos ficticios.</p>
    <Link href="/dashboard" className="mt-4 inline-block rounded-xl bg-blue-700 px-5 py-3 font-semibold text-white">
     Ir al inicio
    </Link>
   </section>:null}

   {demo&&paso===1&&<section className="rounded-2xl bg-white p-6 shadow-sm">
    <h2 className="text-2xl font-bold">1. ¿Están todos tus trabajadores?</h2>
    <p className="mt-2 text-slate-600">
     Hay <strong>{trabajadores.length}</strong> personas registradas.
     De ellas, <strong>{conPension}</strong> tienen un sistema de pensiones indicado.
    </p>
    {trabajadores.length===0?<p className="mt-4 rounded-xl bg-amber-50 p-4 text-amber-950">
     Todavía no hay trabajadores. Agrégalos primero.
    </p>:<div className="mt-4 grid gap-2 sm:grid-cols-2">
     {trabajadores.map(t=><div key={t.id_trabajador} className="rounded-xl border p-4">
      <p className="font-semibold">{t.nombres} {t.apellidos}</p>
      <p className="mt-1 text-sm text-slate-600">Sueldo de prueba: {moneda.format(Number(t.sueldo))}</p>
      <p className="mt-1 text-sm text-slate-600">
       Pensiones: {t.sistema_pension==="SIN_ASIGNAR"?"Falta elegir ONP o AFP":t.sistema_pension}
      </p>
     </div>)}
    </div>}
    <Link href="/demo/trabajadores"
     className="mt-5 inline-block rounded-xl border border-blue-300 px-5 py-3 font-semibold text-blue-700">
     Agregar o corregir personal
    </Link>
   </section>}
   {demo&&paso===2&&<section className="rounded-2xl bg-white p-6 shadow-sm">
    <h2 className="text-2xl font-bold">2. Revisa las asistencias</h2>
    <p className="mt-2 text-slate-600">
     Los permisos, descansos y tardanzas se revisan antes de calcular.
     Un día sin registro no es automáticamente una falta.
    </p>
    {resultadoControl.error?<p className="mt-4 text-amber-900">
     No se pudo consultar el control de este mes.</p>:
     <div className="mt-5 space-y-3">
      {(["DIAS_SIN_REGISTRO","REVISIONES_PENDIENTES","CIERRE_ASISTENCIA"] as const)
       .map(codigo=>{const c=controlPorCodigo.get(codigo);
        return <div key={codigo} className="rounded-xl border p-4">
         <h3 className="font-semibold">{codigo==="DIAS_SIN_REGISTRO"?
           "Días programados sin registro":codigo==="REVISIONES_PENDIENTES"?
           "Incidencias por revisar":"Estado del periodo de asistencia"}</h3>
         <p className="mt-1 text-sm text-slate-600">{c?.detalle??"Dato pendiente de consulta"}</p>
        </div>;
       })}
     </div>}
    <div className="mt-5 flex flex-wrap gap-3">
     <Link href={`/demo/asistencias?periodo=${periodo}`}
       className="rounded-xl bg-blue-700 px-4 py-3 font-semibold text-white">
       Registrar asistencias
     </Link>
     <Link href="/demo/revision-incidencias"
       className="rounded-xl border px-4 py-3 font-semibold text-blue-700">
       Revisar incidencias
     </Link>
    </div>
   </section>}
   {demo&&paso===3&&<section className="rounded-2xl bg-white p-6 shadow-sm">
    <h2 className="text-2xl font-bold">3. ¿Qué falta para calcular correctamente?</h2>
    <p className="mt-2 text-slate-600">
     Cada trabajador necesita datos para diez temas laborales.
     La falta de un dato no equivale a un pago de cero soles.
    </p>
    {resultadoBrechas.error?<p className="mt-4 text-amber-900">
     No se pudo consultar la lista de datos pendientes para este periodo.</p>:<>
     <p className="mt-4 text-sm font-semibold">
      {brechas.length} revisiones identificadas · Ninguna habilita pago oficial
     </p>
     <div className="mt-4 space-y-3">
      {trabajadores.map(t=>{
       const propios=brechas.filter(b=>b.id_trabajador===t.id_trabajador);
       return <details key={t.id_trabajador} className="rounded-xl border border-slate-200"
         open={trabajadores.length===1}>
        <summary className="cursor-pointer p-4 text-base font-semibold hover:bg-slate-50">
         {t.nombres} {t.apellidos}
         <span className="ml-2 text-xs font-normal text-slate-600">
          · {propios.length} puntos por comprobar
         </span>
        </summary>
        <div className="space-y-2 border-t p-4">
         {temas.map(([tema,titulo])=>{
          const item=propios.find(b=>b.tema===tema);
          return <details key={tema} className="rounded-lg bg-slate-50">
           <summary className="cursor-pointer p-3 text-sm font-semibold hover:bg-slate-100">
            {titulo} <span className="font-normal text-amber-800">
             · {item?.estado.replaceAll("_"," ").toLowerCase()??"pendiente"}
            </span>
           </summary>
           <div className="space-y-2 border-t border-slate-200 p-3 text-sm">
            <p>{item?.explicacion??"Pendiente de revisión."}</p>
            <p className="font-semibold text-blue-900">
             Qué hacer: {item?.siguiente_paso??"Completar los datos del trabajador."}
            </p>
           </div>
          </details>;
         })}
        </div>
       </details>;
      })}
      {trabajadores.length===0&&<p className="rounded-xl bg-amber-50 p-4 text-amber-900">
       Primero registra a tu personal para ver qué falta comprobar.
      </p>}
     </div>
    </>}
    <Link href="/demo/motor-laboral"
      className="mt-5 inline-block rounded-xl border border-blue-300 px-5 py-3 font-semibold text-blue-700">
     Abrir calculadoras de práctica
    </Link>
   </section>}
   {demo&&paso===4&&<section className="rounded-2xl bg-white p-6 shadow-sm">
    <h2 className="text-2xl font-bold">4. Consulta las simulaciones</h2>
    <p className="mt-2 text-slate-600">
     Puedes revisar cálculos ONP/AFP y escenarios de sueldos.
     No utilices esos importes para pagar ni declarar impuestos.
    </p>
    <div className="mt-5 rounded-xl border border-amber-300 bg-amber-50 p-4">
     <h3 className="font-semibold text-amber-950">Resultado del control</h3>
     <p className="mt-2 text-sm text-amber-900">
      {resultadoControl.error?"No se pudo verificar el periodo.":
       `${bloqueos} condiciones impiden emitir una planilla legal completa.`}
      Los resultados disponibles son educativos.
     </p>
    </div>
    <div className="mt-5 flex flex-wrap gap-3">
     <Link href={`/demo/resumen-sueldo?periodo=${periodo}`} className="rounded-xl bg-blue-700 px-5 py-3 font-semibold text-white">
      Ver resumen de sueldos
     </Link>
     <Link href={`/demo/control-calidad?periodo=${periodo}`}
      className="rounded-xl border px-5 py-3 font-semibold text-blue-700">
      Ver el detalle del control
     </Link>
    </div>
   </section>}
   {demo&&<nav aria-label="Continuar preparación"
     className="flex items-center justify-between gap-3">
    {paso>1?<Link href={hrefPaso(paso-1)}
      className="rounded-xl border bg-white px-5 py-3 font-semibold text-blue-700">
      Anterior
    </Link>:<span/>}
    {paso<4?<Link href={hrefPaso(paso+1)}
      className="rounded-xl bg-blue-700 px-5 py-3 font-semibold text-white">
      Siguiente paso
    </Link>:<Link href="/dashboard"
      className="rounded-xl border bg-white px-5 py-3 font-semibold text-blue-700">
      Terminar y volver al inicio
    </Link>}
   </nav>}
  </div>
 </main>;
}
export default function PrepararPlanillaPage(props:Props){
 return <Suspense fallback={<main className="p-8">Preparando tu guía...</main>}>
  <Contenido {...props}/>
 </Suspense>;
}
