"use client";
import { useState } from "react";
import { simular } from "../../../../lib/mype/simulacion";
export default function Simulador(){
 const [bruto,B]=useState("1500"),[pension,P]=useState("13"),[salud,S]=useState("9"),[quinta,Q]=useState("0"),[otros,O]=useState("0");
 const [resultado,R]=useState<ReturnType<typeof simular>|null>(null),[error,E]=useState("");
 const campos=[["Sueldo bruto (S/)",bruto,B],["Pensión hipotética (%)",pension,P],["Salud hipotética (%)",salud,S],["Quinta categoría manual (S/)",quinta,Q],["Otros descuentos (S/)",otros,O]] as const;
 const moneda=(n:number)=>new Intl.NumberFormat("es-PE",{style:"currency",currency:"PEN"}).format(n/100);
 return <section className="rounded-2xl border bg-white p-5 space-y-4">
 <h2 className="text-xl font-bold">Simulación individual</h2><p className="text-sm text-amber-900">Solo datos ficticios. Tasas manuales, no validadas legalmente. No guarda ni emite pagos.</p>
 <form className="grid gap-3 sm:grid-cols-2" onSubmit={e=>{e.preventDefault();R(null);E("");try{if(campos.some(c=>!/^\d+(\.\d{1,2})?$/.test(c[1])))throw new Error("Completa todos los campos con hasta dos decimales.");R(simular({brutoCentimos:Math.round(Number(bruto)*100),pensionBp:Math.round(Number(pension)*100),saludBp:Math.round(Number(salud)*100),quintaCentimos:Math.round(Number(quinta)*100),otrosDescuentosCentimos:Math.round(Number(otros)*100)}));}catch(err){E(err instanceof Error?err.message:"Datos inválidos");}}}>
 {campos.map(([label,value,set])=><label key={label} className="text-sm font-semibold">{label}<input className="block w-full rounded border p-2" type="number" min="0" step="0.01" required value={value} onChange={e=>{set(e.target.value);R(null);E("");}}/></label>)}
 <button className="rounded-xl bg-slate-900 p-3 text-white">Simular</button></form>
 {error&&<p role="alert" className="text-red-700">{error}</p>}
 {resultado&&<dl aria-live="polite" className="grid gap-3 sm:grid-cols-2">{([["Pensión",resultado.pension],["Descuentos totales",resultado.descuentos],["Aporte de salud",resultado.salud],["Sueldo neto",resultado.neto],["Costo empresarial parcial",resultado.costo]] as const).map(([label,value])=><div key={label} className="rounded-lg bg-slate-50 p-3"><dt>{label}</dt><dd className="text-xl font-bold">{moneda(value)}</dd></div>)}</dl>}
 </section>;
}
