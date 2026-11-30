"use client";
import { useState, type FormEvent } from "react";
import { createClient } from "../../../lib/supabase/client";

type Trabajador={id_trabajador:string;nombres:string;apellidos:string;sueldo:number|string};
type Resultado={orden:number;componente:string;monto_referencial:number|string|null;unidad:string;estado:string;explicacion:string;fuente_url:string|null};
const componentes:Record<string,string>={
 REGIMEN_LABORAL:"Régimen aplicable",ESSALUD_EMPLEADOR:"EsSalud (costo del empleador)",
 RENTA_QUINTA_ANUAL:"Renta quinta (impuesto anual)",ASIGNACION_FAMILIAR:"Asignación familiar",
 SOBRETIEMPO:"Horas extras",TRABAJO_NOCTURNO:"Trabajo nocturno",
 TARDANZA_INASISTENCIA_LICENCIA:"Tardanzas, ausencias y licencias",
 CTS_REFERENCIAL:"CTS referencial",GRATIFICACION_REFERENCIAL:"Gratificación referencial",
 VACACIONES_DIAS_PROPORCIONALES:"Vacaciones (días proporcionales)",
 LIQUIDACION_POR_CESE:"Liquidación por cese",
};
const dinero=new Intl.NumberFormat("es-PE",{style:"currency",currency:"PEN"});
export default function SimuladorLaboral({trabajadores}:{trabajadores:Trabajador[]}){
 const [id,setId]=useState("");
 const [periodo,setPeriodo]=useState("2026-11");
 const [horas1,setHoras1]=useState("0");
 const [horas3,setHoras3]=useState("0");
 const [ingresoAnual,setIngresoAnual]=useState("");
 const [meses,setMeses]=useState("0");
 const [gratificacion,setGratificacion]=useState("0");
 const [baseEsSalud,setBaseEsSalud]=useState("");
 const [enCurso,setEnCurso]=useState(false);
 const [mensaje,setMensaje]=useState("");
 const [resultado,setResultado]=useState<Resultado[]>([]);
 async function calcular(e:FormEvent<HTMLFormElement>){
  e.preventDefault();
  if(enCurso)return;
  setMensaje("");setResultado([]);
  if(!id||!/^(2026)-(10|11|12)$/.test(periodo)
  || !/^\d+(\.\d{1,2})?$/.test(horas1)
  || !/^\d+(\.\d{1,2})?$/.test(horas3)
  || Number(horas1)>2||Number(horas3)>30
  || !/^[0-6]$/.test(meses)
  || !/^\d+(\.\d{1,2})?$/.test(gratificacion)
  || (ingresoAnual!==""&&!/^\d+(\.\d{1,2})?$/.test(ingresoAnual))
  || (baseEsSalud!==""&&!/^\d+(\.\d{1,2})?$/.test(baseEsSalud))){
   setMensaje("Comprueba el periodo y los importes de la simulación.");
   return;
  }
  setEnCurso(true);
  try{
   const datos:Record<string,number>={
    horas_extra_25:Number(horas1),horas_extra_35:Number(horas3),
    meses_completos:Number(meses),
    gratificacion_anterior:Number(gratificacion),
   };
   if(ingresoAnual!=="")datos.ingreso_quinta_anual=Number(ingresoAnual);
   if(baseEsSalud!=="")datos.base_essalud=Number(baseEsSalud);
   const supabase=createClient();
   const {data,error}=await supabase.rpc("simular_componentes_laborales_demo",{
    p_trabajador:id,p_periodo:`${periodo}-01`,p_datos:datos,
   });
   if(error){setMensaje("No se pudo simular: "+(error.code??"verifica sesión y datos"));return;}
   setResultado((data??[]) as Resultado[]);
  }catch{
   setMensaje("Ocurrió un error al consultar el motor de simulación.");
  }finally{setEnCurso(false);}
 }
 return <section className="rounded-xl bg-white p-6 shadow-sm">
  <h2 className="text-xl font-bold">Calculadora educativa por trabajador</h2>
  <p className="mt-2 text-sm text-slate-600">
   Los valores están basados en supuestos introducidos para practicar.
   La retención mensual de quinta, los descuentos por ausencias y el cese no se calculan automáticamente.
  </p>
  <form onSubmit={calcular} className="mt-5 grid gap-4 sm:grid-cols-2">
   <label className="flex flex-col gap-2 text-sm">Trabajador
    <select value={id} onChange={e=>setId(e.target.value)} required className="rounded-lg border p-3">
     <option value="">Seleccionar trabajador</option>
     {trabajadores.map(t=><option key={t.id_trabajador} value={t.id_trabajador}>
      {t.nombres} {t.apellidos} — {dinero.format(Number(t.sueldo))}
     </option>)}
    </select>
   </label>
   <label className="flex flex-col gap-2 text-sm">Periodo
    <select value={periodo} onChange={e=>setPeriodo(e.target.value)}
     className="rounded-lg border p-3">
     <option value="2026-10">Octubre 2026</option>
     <option value="2026-11">Noviembre 2026</option>
     <option value="2026-12">Diciembre 2026</option>
    </select>
   </label>
   <label className="flex flex-col gap-2 text-sm">Primeras horas extra (0–2)
    <input type="number" min={0} max={2} step="0.25" value={horas1}
     onChange={e=>setHoras1(e.target.value)} className="rounded-lg border p-3"/>
   </label>
   <label className="flex flex-col gap-2 text-sm">Horas extra adicionales
    <input type="number" min={0} max={30} step="0.25" value={horas3}
     onChange={e=>setHoras3(e.target.value)} className="rounded-lg border p-3"/>
   </label>
   <label className="flex flex-col gap-2 text-sm">Ingreso anual de quinta supuesto (S/)
    <input type="number" min={0} max={1000000} step="0.01" value={ingresoAnual}
     placeholder="Opcional" onChange={e=>setIngresoAnual(e.target.value)}
     className="rounded-lg border p-3"/>
   </label>
   <label className="flex flex-col gap-2 text-sm">
    Base total afecta a EsSalud del ejemplo (S/)
    <input type="number" min={0} step="0.01" value={baseEsSalud}
     placeholder="Obligatoria para obtener importe EsSalud"
     onChange={e=>setBaseEsSalud(e.target.value)}
     className="rounded-lg border p-3"/>
    <span className="text-xs text-slate-500">
     Incluye sueldo y otros conceptos remunerativos conocidos, como asignación
     familiar cuando corresponda. No se presupone igual al sueldo básico.
    </span>
   </label>
   <label className="flex flex-col gap-2 text-sm">Meses completos ilustrativos (0–6)
    <input type="number" min={0} max={6} step={1} value={meses}
     onChange={e=>setMeses(e.target.value)} className="rounded-lg border p-3"/>
   </label>
   <label className="flex flex-col gap-2 text-sm">Gratificación anterior hipotética (S/)
    <input type="number" min={0} max={1000000} step="0.01" value={gratificacion}
     onChange={e=>setGratificacion(e.target.value)}
     className="rounded-lg border p-3"/>
   </label>
   <button disabled={enCurso} className="rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white disabled:opacity-50 sm:col-span-2">
    {enCurso?"Calculando...":"Simular los diez pendientes"}
   </button>
  </form>
  {mensaje&&<p role="alert" className="mt-4 rounded-lg bg-amber-50 p-4 text-amber-900">{mensaje}</p>}
  {resultado.length>0&&<div className="mt-6 space-y-3">
   <p className="rounded-lg bg-rose-50 p-4 text-sm font-semibold text-rose-900">
    ESCENARIO NO APTO PARA PAGO. No suma los conceptos como una nómina final ni genera boletas.
   </p>
   {resultado.map(r=><article key={r.orden} className="rounded-lg border p-4">
    <div className="flex flex-wrap justify-between gap-3">
     <h3 className="font-semibold">{componentes[r.componente]??r.componente}</h3>
     <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold">
      {r.estado.replaceAll("_"," ")}
     </span>
    </div>
    <p className="mt-2 text-lg font-bold">
     {r.monto_referencial===null?"Sin importe autorizado":r.unidad==="DIAS"?
      `${Number(r.monto_referencial)} días`:dinero.format(Number(r.monto_referencial))}
    </p>
    <p className="mt-2 text-sm text-slate-600">{r.explicacion}</p>
    {r.fuente_url&&<a href={r.fuente_url} rel="noopener noreferrer"
      target="_blank" className="mt-2 inline-block text-sm text-blue-700 underline">
      Consultar fuente de referencia
     </a>}
   </article>)}
  </div>}
 </section>;
}
