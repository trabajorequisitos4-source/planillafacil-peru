import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "../../../lib/supabase/server";
import { agregarAjuste, desactivarAjuste } from "./actions";
import { guardarCaptura } from "./captura-actions";

type Props={searchParams:Promise<{periodo?:string;estado?:string}>};
type Escenario={
 id_trabajador:string;nombres:string;apellidos:string;sistema_pension:string;
 sueldo_base:number|string;aporte_fondo:number|string;prima_seguro:number|string;
 comision_sueldo:number|string;descuento_pension:number|string;
 ingresos_referenciales:number|string;descuentos_referenciales:number|string;
 neto_pension_sin_ajustes:number|string;neto_escenario:number|string;
 cantidad_ajustes:number;requiere_revision:boolean;
};
type Concepto={codigo:string;nombre:string;naturaleza:string};
type Ajuste={
 id_ajuste:string;id_trabajador:string;codigo:string;
 importe:number|string;nota:string;activo:boolean;
};

const formato=new Intl.NumberFormat("es-PE",{style:"currency",currency:"PEN"});
const soles=(n:number|string)=>formato.format(Number(n));
const nombres:Record<string,string>={
 creado:"Ajuste hipotético agregado; no se modificó ninguna planilla.",
 desactivado:"Ajuste desactivado. El historial permanece guardado.",
 invalido:"Verifica el trabajador, concepto, importe y periodo.",
 error:"No se pudo modificar el escenario. Comprueba los datos y la vigencia de la prueba.",
 captura_invalida:"Escribe una etiqueta válida para la captura.",
 captura_error:"No fue posible guardar la captura del escenario.",
};

async function Contenido({searchParams}:Props){
 await connection();
 const {periodo:mesParam,estado}=await searchParams;
 const periodo=mesParam&&/^\d{4}-(0[1-9]|1[0-2])$/.test(mesParam)?mesParam:"2026-11";
 const supabase=await createClient();
 const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user)redirect("/login");
 const {data:demo,error:demoError}=await supabase.from("entornos_demo")
  .select("id_demo").eq("id_usuario",user.id).maybeSingle();
 if(demoError)throw new Error("No se pudo consultar la demostración.");
 const [conceptos,ajustes]=demo?await Promise.all([
  supabase.from("demo_conceptos_simulacion")
   .select("codigo,nombre,naturaleza").eq("activo",true).order("nombre"),
  supabase.from("demo_ajustes_simulacion")
   .select("id_ajuste,id_trabajador,codigo,importe,nota,activo")
   .eq("id_demo",demo.id_demo).eq("periodo",`${periodo}-01`)
   .order("registrado_en",{ascending:false}),
 ]):[
  {data:[] as Concepto[],error:null},
  {data:[] as Ajuste[],error:null},
 ];
 if(conceptos.error||ajustes.error)throw new Error("No se pudieron cargar ajustes.");

 let resumen:Escenario[]=[];
 let errorCalculo="";
 if(demo){
  const {data,error}=await supabase.rpc("simular_escenario_conceptos_demo",{
   p_periodo:`${periodo}-01`,
  });
  if(error)errorCalculo="No se pudo calcular el escenario. Comprueba que existan tasas pensionarias aprobadas para ese mes y trabajadores elegibles.";
  else resumen=(data??[]) as Escenario[];
 }
 const trabajadores=new Map(resumen.map(r=>[
  r.id_trabajador,`${r.nombres} ${r.apellidos}`,
 ]));
 const listaConceptos=(conceptos.data??[]) as Concepto[];
 const listaAjustes=(ajustes.data??[]) as Ajuste[];
 const activo=listaAjustes.filter(a=>a.activo);
 const totales=resumen.reduce((a,r)=>({
  bruto:a.bruto+Number(r.sueldo_base),
  pension:a.pension+Number(r.descuento_pension),
  extras:a.extras+Number(r.ingresos_referenciales),
  descuentos:a.descuentos+Number(r.descuentos_referenciales),
  neto:a.neto+Number(r.neto_escenario),
 }),{bruto:0,pension:0,extras:0,descuentos:0,neto:0});

 return <main className="min-h-screen bg-slate-100 p-5 text-slate-900">
  <div className="mx-auto max-w-6xl space-y-6">
   <Link href="/demo/planillas" className="text-blue-700 underline">
    Volver a planillas
   </Link>
   <header>
    <p className="text-sm font-semibold text-blue-700">LABORATORIO DE ESCENARIOS</p>
    <h1 className="mt-2 text-3xl font-bold">Conceptos y ajustes de planilla</h1>
    <p className="mt-2 text-slate-600">
     Simula importes adicionales o reducciones hipotéticas sin alterar el sueldo,
     la base pensionaria ni las planillas emitidas. No es una boleta de pago.
    </p>
   </header>
   {estado&&nombres[estado]&&<p role={["creado","desactivado"].includes(estado)?"status":"alert"}
    className="rounded-xl bg-blue-50 p-4 text-blue-900">{nombres[estado]}</p>}

   <section className="rounded-xl bg-white p-5 shadow-sm">
    <form method="get" className="flex flex-wrap items-end gap-3">
     <label className="flex flex-col gap-2 text-sm">Periodo
      <input name="periodo" type="month" defaultValue={periodo} required
       className="rounded-lg border p-3"/>
     </label>
     <button className="rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white">
      Consultar escenario
     </button>
    </form>
   </section>

   {errorCalculo&&<p role="alert" className="rounded-xl bg-amber-50 p-5 text-amber-950">
    {errorCalculo}
   </p>}

   {!errorCalculo&&resumen.length>0&&<>
    <section className="rounded-xl border border-indigo-200 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-bold">Guardar una copia del escenario</h2>
      <p className="mt-2 text-sm text-slate-600">
        Guarda una fotografía inmutable de los importes actuales. No genera ni
        modifica una planilla oficial y conserva las advertencias del cálculo.
      </p>
      <form action={guardarCaptura} className="mt-4 flex flex-wrap items-end gap-3">
        <input type="hidden" name="periodo" value={periodo}/>
        <label className="flex flex-1 flex-col gap-2 text-sm">
          Etiqueta de referencia
          <input name="etiqueta" maxLength={100} required
            defaultValue={`Escenario educativo ${periodo}`}
            className="rounded-lg border p-3"/>
        </label>
        <button className="rounded-lg bg-indigo-700 px-5 py-3 font-semibold text-white">
          Guardar captura
        </button>
      </form>
      <div className="mt-4 flex flex-wrap gap-4 text-sm font-semibold text-blue-700">
        <Link href={`/demo/historial-escenarios?periodo=${periodo}`} className="underline">
          Consultar historial
        </Link>
        <Link href={`/demo/escenarios-planilla/exportar?periodo=${periodo}`} className="underline">
          Exportar CSV del escenario actual
        </Link>
      </div>
    </section>
    <div className="grid gap-3 sm:grid-cols-5">
     {([
      ["Sueldos base",totales.bruto],
      ["Pensión ONP/AFP",totales.pension],
      ["Ingresos hipotéticos",totales.extras],
      ["Reducciones hipotéticas",totales.descuentos],
      ["Neto del escenario",totales.neto],
     ] as [string,number][]).map(([label,valor])=>
      <div key={label} className="rounded-xl bg-white p-4 shadow-sm">
       <p className="text-xs text-slate-600">{label}</p>
       <p className="mt-2 text-xl font-bold">{soles(valor)}</p>
      </div>
     )}
    </div>
    <section className="overflow-x-auto rounded-xl bg-white shadow-sm">
     <table className="w-full min-w-[1050px] text-left text-sm">
      <thead className="bg-slate-50">
       <tr>
        <th className="p-3">Trabajador</th>
        <th className="p-3">Sistema</th>
        <th className="p-3 text-right">Sueldo</th>
        <th className="p-3 text-right">Pensión</th>
        <th className="p-3 text-right">Ingresos hip.</th>
        <th className="p-3 text-right">Reducciones hip.</th>
        <th className="p-3 text-right">Neto escenario</th>
        <th className="p-3">Revisión</th>
       </tr>
      </thead>
      <tbody>
       {resumen.map(r=><tr key={r.id_trabajador} className="border-t">
        <td className="p-3 font-semibold">{r.nombres} {r.apellidos}</td>
        <td className="p-3">{r.sistema_pension}</td>
        <td className="p-3 text-right">{soles(r.sueldo_base)}</td>
        <td className="p-3 text-right">{soles(r.descuento_pension)}</td>
        <td className="p-3 text-right">{soles(r.ingresos_referenciales)}</td>
        <td className="p-3 text-right">{soles(r.descuentos_referenciales)}</td>
        <td className="p-3 text-right font-bold">{soles(r.neto_escenario)}</td>
        <td className="p-3 text-xs">{r.requiere_revision?"Revisar: solo escenario":"Sin alertas"}</td>
       </tr>)}
      </tbody>
     </table>
    </section>
   </>}

   <section className="rounded-xl bg-white p-6 shadow-sm">
    <h2 className="text-xl font-bold">Agregar ajuste de simulación</h2>
    <p className="mt-2 text-sm text-slate-600">
     Estos conceptos no son bonificaciones ni descuentos laborales reconocidos.
     No afectan las tasas de ONP/AFP.
    </p>
    {resumen.length===0?<p className="mt-4 text-amber-900">
     Selecciona un mes con tasas pensionarias aprobadas y trabajadores elegibles.
    </p>:<form action={agregarAjuste} className="mt-5 grid gap-4 sm:grid-cols-2">
     <input type="hidden" name="periodo" value={periodo}/>
     <label className="flex flex-col gap-2 text-sm">Trabajador
      <select name="trabajador" required className="rounded-lg border p-3">
       <option value="">Seleccionar</option>
       {resumen.map(r=><option key={r.id_trabajador} value={r.id_trabajador}>
        {r.nombres} {r.apellidos}
       </option>)}
      </select>
     </label>
     <label className="flex flex-col gap-2 text-sm">Concepto educativo
      <select name="codigo" required className="rounded-lg border p-3">
       {listaConceptos.map(c=><option key={c.codigo} value={c.codigo}>
        {c.nombre}
       </option>)}
      </select>
     </label>
     <label className="flex flex-col gap-2 text-sm">Importe (S/)
      <input name="importe" inputMode="decimal" required placeholder="125.25"
       className="rounded-lg border p-3"/>
     </label>
     <label className="flex flex-col gap-2 text-sm">Nota de simulación
      <input name="nota" maxLength={300} placeholder="Caso hipotético"
       className="rounded-lg border p-3"/>
     </label>
     <button className="rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white sm:col-span-2">
      Agregar al escenario
     </button>
    </form>}
   </section>

   <section className="rounded-xl bg-white p-6 shadow-sm">
    <h2 className="text-xl font-bold">Ajustes activos del escenario</h2>
    {activo.length===0?<p className="mt-3 text-slate-600">
     Aún no hay ajustes de simulación para este mes.
    </p>:<div className="mt-4 space-y-3">{activo.map(a=>
     <div key={a.id_ajuste} className="flex flex-wrap items-center gap-3 rounded-lg border p-4">
      <div className="min-w-[200px] flex-1">
       <p className="font-semibold">{trabajadores.get(a.id_trabajador)??"Trabajador"}</p>
       <p className="text-xs text-slate-600">
        {listaConceptos.find(c=>c.codigo===a.codigo)?.nombre??a.codigo}
        {a.nota?` · ${a.nota}`:""}
       </p>
      </div>
      <span className="font-bold">{soles(a.importe)}</span>
      <form action={desactivarAjuste}>
       <input type="hidden" name="id_ajuste" value={a.id_ajuste}/>
       <input type="hidden" name="periodo" value={periodo}/>
       <button className="rounded-lg border border-amber-300 px-4 py-2 text-sm font-semibold text-amber-900">
        Desactivar
       </button>
      </form>
     </div>
    )}</div>}
   </section>
   <p className="text-sm text-amber-900">
    Advertencia: la comisión anual AFP sobre saldo no se descuenta del sueldo
    mensual. Los importes hipotéticos no se incorporan a la base pensionable
    ni tributaria. No se calculan aquí EsSalud, renta de quinta categoría,
    CTS, gratificaciones, ausencias ni vacaciones. Nunca utilices este
    escenario como monto oficial de pago.
   </p>
  </div>
 </main>;
}
export default function EscenariosPage(props:Props){
 return <Suspense fallback={<main className="p-8">Calculando escenario...</main>}>
  <Contenido {...props}/>
 </Suspense>;
}
