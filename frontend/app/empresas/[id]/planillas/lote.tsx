"use client";
import {useState} from "react";
import {simularLote} from "../../../../lib/mype/lote";
type Fila={id:string;bruto:string;pension:string;salud:string;quinta:string;otros:string};
const nueva=(id:string):Fila=>({id,bruto:"1500",pension:"13",salud:"9",quinta:"0",otros:"0"});
const campos=[["bruto","Sueldo S/"],["pension","Pensión %"],["salud","Salud %"],["quinta","Quinta S/"],["otros","Otros S/"]] as const;
const moneda=(n:number)=>new Intl.NumberFormat("es-PE",{style:"currency",currency:"PEN"}).format(n/100);
export default function Lote(){
 const [filas,F]=useState<Fila[]>([nueva("1"),nueva("2")]),[secuencia,S]=useState(3),[error,E]=useState(""),[resultado,R]=useState<ReturnType<typeof simularLote>|null>(null);
 function limpiar(){R(null);E("");}
 function centimos(s:string){if(!/^\d+(\.\d{1,2})?$/.test(s))throw Error("Complete los campos con hasta dos decimales");return Math.round(Number(s)*100);}
 return <section className="rounded-2xl border bg-white p-5 space-y-4"><h2 className="text-xl font-bold">Simulación colectiva</h2><p className="text-sm text-amber-900">Datos ficticios y tasas manuales. No constituye una planilla oficial.</p>
 <form onSubmit={e=>{e.preventDefault();limpiar();try{R(simularLote(filas.map(f=>({id:f.id,brutoCentimos:centimos(f.bruto),pensionBp:centimos(f.pension),saludBp:centimos(f.salud),quintaCentimos:centimos(f.quinta),otrosDescuentosCentimos:centimos(f.otros)}))));}catch(err){E(err instanceof Error?err.message:"Error de simulación");}}} className="space-y-3">
 {filas.map(f=><fieldset key={f.id} className="border rounded-lg p-3 grid gap-2 sm:grid-cols-3"><legend>Trabajador ficticio {f.id}</legend>{campos.map(([k,label])=><label key={k} className="text-sm">{label}<input required type="number" min="0" step="0.01" className="block w-full border rounded p-2" value={f[k]} onChange={e=>{F(old=>old.map(x=>x.id===f.id?{...x,[k]:e.target.value}:x));limpiar();}}/></label>)}<button type="button" disabled={filas.length===1} onClick={()=>{F(old=>old.filter(x=>x.id!==f.id));limpiar();}}>Quitar</button></fieldset>)}
 <div className="flex gap-3 flex-wrap"><button type="button" disabled={filas.length>=100} className="border rounded p-2" onClick={()=>{F(old=>[...old,nueva(String(secuencia))]);S(secuencia+1);limpiar();}}>Agregar trabajador</button><button className="bg-slate-900 text-white rounded p-2">Simular nómina</button></div></form>
 {error&&<p role="alert" className="text-red-700">{error}</p>}
 {resultado&&<div aria-live="polite" className="space-y-3"><div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr><th>Trabajador</th><th>Bruto</th><th>Descuentos</th><th>Neto</th><th>Costo parcial</th></tr></thead><tbody>{resultado.resultados.map(r=><tr key={r.id}><td>{r.id}</td><td>{moneda(r.bruto)}</td><td>{moneda(r.descuentos)}</td><td>{moneda(r.neto)}</td><td>{moneda(r.costo)}</td></tr>)}</tbody><tfoot><tr className="font-bold"><td>Total</td><td>{moneda(resultado.totales.bruto)}</td><td>{moneda(resultado.totales.descuentos)}</td><td>{moneda(resultado.totales.neto)}</td><td>{moneda(resultado.totales.costo)}</td></tr></tfoot></table></div></div>}
 </section>;
}
