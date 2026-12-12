"use client";
import {useState} from "react";
import {beneficios} from "../../../../lib/mype/beneficios";
export default function Beneficios(){
 const [regimen,G]=useState("PEQUENA"),[base,B]=useState("1800"),[meses,M]=useState("6"),[dias,D]=useState("15"),[bono,N]=useState("9");
 const [r,R]=useState<ReturnType<typeof beneficios>|null>(null),[error,E]=useState("");
 const campos=[["Base hipotética común (S/)",base,B],["Meses completos (CTS y gratificación)",meses,M],["Días de vacaciones pendientes",dias,D],["Bonificación extraordinaria (%)",bono,N]] as const;
 return <section className="rounded-2xl border bg-white p-5 space-y-3"><h2 className="text-xl font-bold">Beneficios sociales · simulación</h2><p>Escenario ficticio simplificado: no determina derechos adquiridos, bases computables, topes acumulados ni liquidación oficial.</p><form className="grid gap-3 sm:grid-cols-2" onSubmit={e=>{e.preventDefault();R(null);E("");try{if(campos.some(c=>!/^\d+(\.\d{1,2})?$/.test(c[1])))throw Error("Datos inválidos");const b=Math.round(Number(base)*100),f=regimen==="MICRO"?0:0.5;R(beneficios({baseCTS:b,baseGratificacion:b,baseVacaciones:b,mesesCTS:Number(meses),diasCTS:0,mesesGratificacion:Number(meses),diasVacacionesPendientes:Number(dias),factorCTS:f,factorGratificacion:f,bonificacionBp:Math.round(Number(bono)*100)}));}catch(err){E(err instanceof Error?err.message:"Error");}}}>
 <label>Escenario<select className="block border p-2" value={regimen} onChange={e=>{G(e.target.value);R(null);}}><option value="MICRO">Micro REMYPE</option><option value="PEQUENA">Pequeña REMYPE</option></select></label>
 {campos.map(([label,v,set])=><label key={label}>{label}<input className="block w-full border p-2" type="number" min="0" step="0.01" required value={v} onChange={e=>{set(e.target.value);R(null);E("");}}/></label>)}<button className="rounded bg-slate-900 text-white p-2">Simular beneficios</button></form>
 {error&&<p role="alert">{error}</p>}{r&&<dl aria-live="polite">{Object.entries(r).map(([k,v])=><div key={k} className="flex justify-between border-b p-2"><dt>{k}</dt><dd>{new Intl.NumberFormat("es-PE",{style:"currency",currency:"PEN"}).format(v/100)}</dd></div>)}</dl>}</section>;
}
