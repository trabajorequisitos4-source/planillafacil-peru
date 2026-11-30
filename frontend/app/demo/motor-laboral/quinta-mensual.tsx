"use client";
import { useState, type FormEvent } from "react";
import { createClient } from "../../../lib/supabase/client";

type Trabajador={id_trabajador:string;nombres:string;apellidos:string;sueldo:number|string};
type Resultado={
 periodo:string;uit_2026:number|string;meses_remuneracion_proyectados:number;
 divisor_sunat:number;ingresos_anuales_estimados:number|string;
 renta_neta_estimada:number|string;impuesto_anual_estimado:number|string;
 retenciones_de_corte_declaradas:number|string;
 retencion_mensual_referencial:number|string;bloquea_emision:boolean;advertencia:string;
};
const moneda=new Intl.NumberFormat("es-PE",{style:"currency",currency:"PEN"});
const soles=(n:number|string)=>moneda.format(Number(n));

function detalleCorte(mes:number){
 if(mes<=3)return "Enero–marzo: cero retenciones de corte, dividir entre 12";
 if(mes===4)return "Abril: retenciones enero–marzo, dividir entre 9";
 if(mes<=7)return "Mayo–julio: retenciones enero–abril, dividir entre 8";
 if(mes===8)return "Agosto: retenciones enero–julio, dividir entre 5";
 if(mes<=11)return "Setiembre–noviembre: retenciones enero–agosto, dividir entre 4";
 return "Diciembre: retenciones enero–noviembre, divisor 1";
}
export default function QuintaMensual({trabajadores}:{trabajadores:Trabajador[]}){
 const [id,setId]=useState("");
 const [mes,setMes]=useState("2026-11");
 const [remuneracion,setRemuneracion]=useState("0");
 const [anteriores,setAnteriores]=useState("0");
 const [gratificaciones,setGratificaciones]=useState("0");
 const [retenciones,setRetenciones]=useState("0");
 const [resultado,setResultado]=useState<Resultado|null>(null);
 const [mensaje,setMensaje]=useState("");
 const [cargando,setCargando]=useState(false);
 async function simular(e:FormEvent<HTMLFormElement>){
  e.preventDefault();
  setResultado(null);setMensaje("");
  const valores=[remuneracion,anteriores,gratificaciones,retenciones];
  if(!id||!/^(2026)-(0[1-9]|1[0-2])$/.test(mes)
   ||valores.some(v=>!/^\d{1,8}(?:\.\d{1,2})?$/.test(v)||Number(v)>10000000)){
   setMensaje("Comprueba el periodo y los importes de la proyección.");
   return;
  }
  setCargando(true);
  try{
   const supabase=createClient();
   const {data,error}=await supabase.rpc("simular_quinta_mensual_demo",{
    p_trabajador:id,p_periodo:`${mes}-01`,
    p_remuneracion_mensual:Number(remuneracion),
    p_ingresos_anteriores:Number(anteriores),
    p_gratificaciones_ordinarias:Number(gratificaciones),
    p_retenciones_corte:Number(retenciones),
   });
   if(error){setMensaje("No se pudo simular. Verifica fecha de ingreso, datos y sesión. Código: "+error.code);return;}
   setResultado((data?.[0]??null) as Resultado|null);
  }catch{
   setMensaje("Ocurrió un error al calcular el impuesto anual proyectado.");
  }finally{setCargando(false);}
 }
 const mesNumero=Number(mes.slice(5,7));
 return <section className="rounded-xl bg-white p-6 shadow-sm">
  <h2 className="text-xl font-bold">Retención mensual referencial de quinta categoría</h2>
  <p className="mt-2 text-sm text-slate-600">
   Basado en el método de proyección de SUNAT. Introduce datos ficticios
   completos: esta calculadora no tiene historial tributario ni certificaciones
   de otros empleadores. No se utiliza automáticamente en la planilla.
  </p>
  <form onSubmit={simular} className="mt-5 grid gap-4 sm:grid-cols-2">
   <label className="flex flex-col gap-2 text-sm">Trabajador
    <select value={id} onChange={e=>setId(e.target.value)}
     required className="rounded-lg border p-3">
     <option value="">Seleccionar</option>
     {trabajadores.map(t=><option key={t.id_trabajador} value={t.id_trabajador}>
      {t.nombres} {t.apellidos}
     </option>)}
    </select>
   </label>
   <label className="flex flex-col gap-2 text-sm">Mes de 2026
    <input type="month" min="2026-01" max="2026-12" value={mes}
     onChange={e=>setMes(e.target.value)} className="rounded-lg border p-3"/>
   </label>
   <label className="flex flex-col gap-2 text-sm">Remuneración mensual proyectada (S/)
    <input type="number" min={0} step="0.01" required value={remuneracion}
     onChange={e=>setRemuneracion(e.target.value)} className="rounded-lg border p-3"/>
   </label>
   <label className="flex flex-col gap-2 text-sm">Ingresos ya percibidos en meses anteriores de 2026 (S/)
    <input type="number" min={0} step="0.01" required value={anteriores}
     onChange={e=>setAnteriores(e.target.value)} className="rounded-lg border p-3"/>
   </label>
   <label className="flex flex-col gap-2 text-sm">Gratificaciones ordinarias proyectadas por incluir (S/)
    <input type="number" min={0} step="0.01" required value={gratificaciones}
     onChange={e=>setGratificaciones(e.target.value)} className="rounded-lg border p-3"/>
   </label>
   <label className="flex flex-col gap-2 text-sm">Retenciones anteriores al corte SUNAT (S/)
    <input type="number" min={0} step="0.01" required value={retenciones}
     onChange={e=>setRetenciones(e.target.value)} className="rounded-lg border p-3"/>
   </label>
   <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700 sm:col-span-2">
    {detalleCorte(mesNumero)}. Los ingresos anteriores incluyen únicamente
    montos de meses ya transcurridos, sin duplicar los proyectados.
   </p>
   <button disabled={cargando}
    className="rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white disabled:opacity-50 sm:col-span-2">
    {cargando?"Calculando...":"Calcular retención hipotética"}
   </button>
  </form>
  {mensaje&&<p role="alert" className="mt-4 rounded-lg bg-amber-50 p-4 text-amber-900">{mensaje}</p>}
  {resultado&&<div className="mt-5 rounded-xl border p-5">
   <p className="text-sm font-bold text-rose-900">SIMULACIÓN NO VÁLIDA PARA DECLARAR NI PAGAR</p>
   <div className="mt-4 grid gap-3 sm:grid-cols-2">
    <div><p className="text-sm text-slate-600">Ingresos anuales proyectados</p>
     <p className="text-xl font-bold">{soles(resultado.ingresos_anuales_estimados)}</p></div>
    <div><p className="text-sm text-slate-600">Impuesto anual estimado</p>
     <p className="text-xl font-bold">{soles(resultado.impuesto_anual_estimado)}</p></div>
    <div><p className="text-sm text-slate-600">Divisor del mes</p>
     <p className="text-xl font-bold">{resultado.divisor_sunat}</p></div>
    <div><p className="text-sm text-slate-600">Retención referencial del mes</p>
     <p className="text-xl font-bold">{soles(resultado.retencion_mensual_referencial)}</p></div>
   </div>
   <p className="mt-4 text-sm text-slate-600">{resultado.advertencia}</p>
  </div>}
  <a className="mt-4 inline-block text-sm font-semibold text-blue-700 underline"
   target="_blank" rel="noopener noreferrer"
   href="https://personas.sunat.gob.pe/trabajador-dependiente/como-me-deben-hacer-retencion-impuesto">
   Consultar método oficial SUNAT
  </a>
 </section>;
}
