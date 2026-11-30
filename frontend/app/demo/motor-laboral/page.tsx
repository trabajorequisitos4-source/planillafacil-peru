import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "../../../lib/supabase/server";
import { configurarPerfilLaboral } from "./actions";
import SimuladorLaboral from "./simulador";
import QuintaMensual from "./quinta-mensual";

type Props={searchParams:Promise<{estado?:string}>};
type Trabajador={id_trabajador:string;nombres:string;apellidos:string;sueldo:number|string};
type Perfil={id_trabajador:string;regimen:string;regimen_verificado:boolean;
 jornada_horas:number|string;asignacion_familiar_acreditada:boolean;
 remype_verificado:boolean};
type Parametro={codigo:string;valor:number|string;unidad:string;vigente_desde:string;vigente_hasta:string};
const estados:Record<string,string>={
 perfil_guardado:"Perfil registrado exclusivamente para demostración. Aún requiere verificación legal.",
 datos_invalidos:"Comprueba trabajador, jornada y régimen.",
 error_perfil:"No se pudo registrar el perfil laboral.",
};
async function Contenido({searchParams}:Props){
 await connection();
 const {estado}=await searchParams;
 const supabase=await createClient();
 const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user)redirect("/login");
 const {data:demo,error:demoError}=await supabase.from("entornos_demo")
  .select("id_demo").eq("id_usuario",user.id).maybeSingle();
 if(demoError)throw new Error("No se pudo verificar la demostración.");
 const [trabajadores,perfiles,parametros]=demo?await Promise.all([
  supabase.from("demo_trabajadores")
   .select("id_trabajador,nombres,apellidos,sueldo")
   .eq("id_demo",demo.id_demo).order("apellidos"),
  supabase.from("demo_perfiles_regimen_laboral")
   .select("id_trabajador,regimen,regimen_verificado,jornada_horas,asignacion_familiar_acreditada,remype_verificado")
   .eq("id_demo",demo.id_demo),
  supabase.from("demo_parametros_legales_referencia")
   .select("codigo,valor,unidad,vigente_desde,vigente_hasta").order("codigo"),
 ]):[
  {data:[] as Trabajador[],error:null},
  {data:[] as Perfil[],error:null},
  {data:[] as Parametro[],error:null},
 ];
 if(trabajadores.error||perfiles.error||parametros.error){
  throw new Error("No se pudieron consultar las referencias del motor.");
 }
 const lista=(trabajadores.data??[]) as Trabajador[];
 const listaPerfiles=(perfiles.data??[]) as Perfil[];
 const tasas=(parametros.data??[]) as Parametro[];
 return <main className="min-h-screen bg-slate-100 px-5 py-8 text-slate-900">
  <div className="mx-auto max-w-6xl space-y-6">
   <Link href="/demo/planillas" className="text-blue-700 underline">
    Volver a planillas
   </Link>
   <header>
    <p className="text-sm font-bold text-blue-700">LABORATORIO LABORAL PERUANO · 2026</p>
    <h1 className="mt-2 text-3xl font-bold">Calculadora laboral de práctica</h1>
    <p className="mt-2 text-slate-600">
     Elige un trabajador y realiza cálculos educativos. Las opciones técnicas
     están ocultas para que solo veas lo que necesitas. No es un sistema de pago.
    </p>
   </header>
   <section className="rounded-xl border border-rose-200 bg-white p-5">
    <h2 className="text-lg font-bold text-rose-900">No habilitado para pagar remuneraciones</h2>
    <p className="mt-2 text-sm text-slate-700">
     Las tasas de referencia y algunas fórmulas tienen respaldo oficial,
     pero no conocemos el régimen verificado ni todos los datos de cada trabajador.
     Los resultados son ejemplos con advertencias. Los descuentos por ausencias,
     la retención mensual de quinta y la liquidación de cese permanecen bloqueados.
     Ningún cálculo de este módulo se guarda en las planillas existentes.
    </p>
   </section>
   {estado&&estados[estado]&&<p role="status" className="rounded-lg bg-blue-50 p-4 text-blue-950">
    {estados[estado]}
   </p>}
   <details className="rounded-xl border border-slate-200 bg-white">
    <summary className="cursor-pointer p-5 text-lg font-bold hover:bg-slate-50">
     ¿De dónde salen las tasas de referencia? (Opcional)
    </summary>
   <section className="border-t border-slate-100 p-5">
    <h2 className="text-xl font-bold">Referencias normativas versionadas</h2>
    <p className="mt-2 text-sm text-slate-600">
     Estas referencias están acotadas a 2026. No asumimos las tasas de 2027.
    </p>
    <div className="mt-4 grid gap-3 sm:grid-cols-3">
     {tasas.map(p=><div key={p.codigo} className="rounded-lg border p-4">
      <p className="text-xs font-semibold text-slate-600">{p.codigo.replaceAll("_"," ")}</p>
      <p className="mt-1 text-xl font-bold">{Number(p.valor)}
       <span className="ml-1 text-xs font-normal text-slate-600">{p.unidad}</span>
      </p>
      <p className="mt-2 text-xs text-slate-500">
       {p.vigente_desde} — {p.vigente_hasta} (fin exclusivo)
      </p>
     </div>)}
    </div>
   </section>
   </details>
   <Link href="/demo/auditoria-perfiles-laborales"
    className="font-semibold text-blue-700 underline">Ver historial de cambios de régimen</Link>
   <details className="rounded-xl border border-slate-200 bg-white">
    <summary className="cursor-pointer p-5 text-lg font-bold hover:bg-slate-50">
      Configurar régimen laboral de un trabajador (opcional)
    </summary>
   <section className="border-t border-slate-100 p-5">
    <h2 className="text-xl font-bold">Configurar régimen de prueba por trabajador</h2>
    <p className="mt-2 text-sm text-slate-600">
     Nunca se marca «verificado» automáticamente. La inscripción REMYPE,
     el tipo de contratación y el régimen deben acreditarse antes de usarlo
     con personal real.
    </p>
    <form action={configurarPerfilLaboral} className="mt-5 grid gap-4 sm:grid-cols-2">
     <label className="flex flex-col gap-2 text-sm">Trabajador
      <select name="trabajador" required className="rounded-lg border p-3">
       <option value="">Seleccionar</option>
       {lista.map(t=><option key={t.id_trabajador} value={t.id_trabajador}>
        {t.nombres} {t.apellidos}
       </option>)}
      </select>
     </label>
     <label className="flex flex-col gap-2 text-sm">Régimen declarado para la simulación
      <select name="regimen" defaultValue="PENDIENTE" className="rounded-lg border p-3">
       <option value="PENDIENTE">Aún no acreditado</option>
       <option value="GENERAL_728">General privado — DL 728</option>
       <option value="MICRO_REMYPE">Microempresa REMYPE</option>
       <option value="PEQUENA_REMYPE">Pequeña empresa REMYPE</option>
      </select>
     </label>
     <label className="flex flex-col gap-2 text-sm">Horas de jornada diaria
      <input name="jornada" type="number" min="1" max="12" step="0.25"
       defaultValue="8" required className="rounded-lg border p-3"/>
     </label>
     <label className="flex flex-col gap-2 text-sm">Asignación familiar acreditada
      <select name="familia" defaultValue="NO" className="rounded-lg border p-3">
       <option value="NO">No acreditada</option>
       <option value="SI">Sí, solo en el escenario educativo</option>
      </select>
     </label>
     <input type="hidden" name="remype" value="NO"/>
     <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-950">
      La inscripción REMYPE solo puede validarse mediante evidencia externa y
      revisión independiente. Este formulario no puede aprobarla.
     </p>
     <label className="flex flex-col gap-2 text-sm">Observaciones
      <input name="observaciones" maxLength={500}
       placeholder="Documento, condición o supuesto por revisar"
       className="rounded-lg border p-3"/>
     </label>
     <button disabled={lista.length===0}
      className="rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white sm:col-span-2 disabled:opacity-50">
      Guardar perfil de simulación
     </button>
    </form>
    <h3 className="mt-5 font-semibold">Perfiles guardados</h3>
    {listaPerfiles.length===0?<p className="mt-2 text-sm text-slate-500">
     Nadie tiene aún un régimen declarado. Es el estado más seguro para empezar.
    </p>:<div className="mt-3 space-y-2">
     {listaPerfiles.map(p=><p key={p.id_trabajador}
      className="rounded-lg border p-3 text-sm">
      {lista.find(t=>t.id_trabajador===p.id_trabajador)?.nombres??"Trabajador"}:
      <strong> {p.regimen.replaceAll("_"," ")}</strong> —
      {p.regimen_verificado?"verificado":"pendiente de verificación legal"}
     </p>)}
    </div>}
   </section>
   </details>
   <Link href="/demo/preparar-planilla?paso=3"
    className="inline-block font-semibold text-blue-700 underline">
    Antes de calcular: ¿qué información laboral falta por trabajador?
   </Link>
   <details className="rounded-xl bg-white shadow-sm" open>
    <summary className="cursor-pointer p-5 text-lg font-bold hover:bg-slate-50">
      1. Calcular conceptos de práctica
    </summary>
    <div className="border-t p-3 sm:p-5">
      <SimuladorLaboral trabajadores={lista}/>
    </div>
   </details>
   <details className="rounded-xl bg-white shadow-sm">
    <summary className="cursor-pointer p-5 text-lg font-bold hover:bg-slate-50">
      2. Calcular impuesto de quinta categoría (opcional)
    </summary>
    <div className="border-t p-3 sm:p-5">
      <QuintaMensual trabajadores={lista}/>
    </div>
   </details>
   <p className="text-xs text-slate-600">
    Este laboratorio no sustituye las reglas oficiales por empresa ni la
    revisión profesional. El impuesto de quinta mostrado corresponde al
    cálculo anual hipotético, no a una retención mensual declarable.
   </p>
  </div>
 </main>;
}
export default function MotorLaboralPage(props:Props){
 return <Suspense fallback={<main className="p-8">Cargando laboratorio...</main>}>
  <Contenido {...props}/>
 </Suspense>;
}
