"use client";
import {useState,type FormEvent} from "react";
import {escenario,resumenCSV,parseIncidencias,centimos,type Caso} from "../../lib/mype/laboratorio";
import {boletaPDF} from "../../lib/mype/boleta";
import type {NominaEntrada} from "../../lib/mype/nomina";
const dinero=(n:number)=>new Intl.NumberFormat("es-PE",{style:"currency",currency:"PEN"}).format(n/100);
const campo="block w-full rounded-lg border border-slate-300 p-2 mt-1";
function descargar(data:Blob,nombre:string){const url=URL.createObjectURL(data);const a=document.createElement("a");a.href=url;a.download=nombre;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function Numero({nombre,titulo,valor="0"}:{nombre:string;titulo:string;valor?:string}){return <label className="text-sm font-medium">{titulo}<input className={campo} name={nombre} type="number" min="0" step="0.01" required defaultValue={valor}/></label>}
export default function Laboratorio(){
 const [casos,C]=useState<Caso[]>([]),[error,E]=useState(""),[periodo,P]=useState("2026-12"),[pension,N]=useState("ONP"),[salud,S]=useState("ESSALUD"),[regimen,G]=useState<NominaEntrada["regimen"]>("PEQUENA_REMYPE");
 const ultimo=casos[casos.length-1],mes=Number(periodo.slice(5));
 function calcular(ev:FormEvent<HTMLFormElement>){
  ev.preventDefault();E("");
  try{
   if(casos.length>=100)throw Error("Máximo 100 casos por sesión. Descarga y limpia el lote.");
   const f=new FormData(ev.currentTarget),v=(k:string)=>String(f.get(k)??"").trim(),m=(k:string)=>centimos(v(k)),i=(k:string)=>{const s=v(k);if(!/^\d{1,4}$/.test(s))throw Error("Entero inválido: "+k);return Number(s);};
   const uit=m("uit");
   const lista=(s:string)=>s===""?[]:s.split(",").map(centimos);
   const entrada:NominaEntrada={periodo,regimen,remypeValidado:f.get("revisado")==="on",derechosRevisados:f.get("revisado")==="on",mesCompleto:true,asistenciaRevisada:f.get("revisado")==="on",sueldo:m("sueldo"),rmv:m("rmv"),jornadaMinutos:i("jornada"),dias:parseIncidencias(v("dias"),periodo),feriadosSinDescanso:i("feriados"),extra1Bp:m("extra1"),extra2Bp:m("extra2"),asignacionFamiliar:m("asignacion"),otrasRemuneraciones:m("otrosHaberes"),pension:pension==="ONP"?{sistema:"ONP",tasa:m("onp")}:{sistema:"AFP",aporte:m("aporte"),prima:m("prima"),comisionFlujo:m("comision"),topeSeguro:m("tope")},salud:salud==="SIS"?"SIS":"ESSALUD",essaludBp:salud==="ESSALUD"?m("essalud"):0,sisAporte:salud==="SIS"?m("sis"):0,tributacion:{mes,uit,regla:{deduccion:m("deduccion"),topes:lista(v("topes")),tasasBp:lista(v("tasas"))},ingresosPrevios:m("previos"),gratificacionesRestantes:m("gratificaciones"),extrasYaPagadosMes:m("extrasPagados"),retenidoEsteMes:m("retenido"),retencionesPrevias:lista(v("retenciones"))},otrosDescuentos:m("descuentos")};
   const caso=escenario(entrada);C(x=>[...x,caso]);
  }catch(e){E(e instanceof Error?e.message:"No se pudo calcular");}
 }
 return <section className="rounded-2xl bg-white p-5 shadow-sm space-y-4"><h2 className="text-xl font-bold">1. Nómina mensual y asiento contable</h2>
 <p className="text-sm text-slate-600">Ejemplo inicial: diciembre 2026, pequeña REMYPE, sueldo S/ 1,800 y ONP. Ajusta el caso y sus tasas; todos los resultados son de prueba.</p>
 <form onSubmit={calcular} className="space-y-4">
 <div className="grid gap-3 sm:grid-cols-3">
 <label className="text-sm">Periodo<input className={campo} type="month" required value={periodo} onChange={e=>P(e.target.value)}/></label>
 <label className="text-sm">Régimen<select className={campo} value={regimen} onChange={e=>G(e.target.value as NominaEntrada["regimen"])}><option value="MICRO_REMYPE">Micro REMYPE</option><option value="PEQUENA_REMYPE">Pequeña REMYPE</option><option value="GENERAL_728">General DL 728</option></select></label>
 <Numero nombre="sueldo" titulo="Sueldo mensual (S/)" valor="1800"/>
 <Numero nombre="jornada" titulo="Minutos ordinarios por día" valor="480"/><Numero nombre="feriados" titulo="Feriados completos trabajados sin descanso"/>
 <Numero nombre="asignacion" titulo="Asignación familiar acreditada (S/)"/><Numero nombre="otrosHaberes" titulo="Otros haberes afectos (S/)"/><Numero nombre="descuentos" titulo="Otros descuentos revisados (S/)"/>
 </div>
 <label className="block text-sm">Incidencias de jornada ordinaria: fecha, minutos extra, minutos tarde (una por línea)<textarea className={campo} name="dias" rows={3} maxLength={3000} placeholder={periodo+"-03,180,15"}/></label>
 <fieldset className="grid gap-3 sm:grid-cols-3 border rounded-xl p-4"><legend className="font-semibold px-1">Pensión y salud</legend>
 <label className="text-sm">Sistema<select className={campo} value={pension} onChange={e=>N(e.target.value)}><option>ONP</option><option>AFP</option></select></label>
 {pension==="ONP"?<Numero nombre="onp" titulo="ONP (%)" valor="13"/>:<><Numero nombre="aporte" titulo="AFP aporte (%)" valor="10"/><Numero nombre="prima" titulo="AFP prima (%)" valor="1.37"/><Numero nombre="comision" titulo="Comisión sobre flujo (%) — 0 para saldo"/><Numero nombre="tope" titulo="Tope asegurable AFP (S/)" valor="12732.70"/></>}
 <label className="text-sm">Salud<select className={campo} value={salud} onChange={e=>S(e.target.value)}><option>ESSALUD</option><option>SIS</option></select></label>
 {salud==="SIS"?<Numero nombre="sis" titulo="Aporte SIS comprobado (S/)" valor="15"/>:<Numero nombre="essalud" titulo="EsSalud (%)" valor="9"/>}
 </fieldset>
 <fieldset className="grid gap-3 sm:grid-cols-3 border rounded-xl p-4"><legend className="font-semibold px-1">Quinta categoría · ingresos conciliados</legend>
 <Numero nombre="previos" titulo="Ingresos gravados meses anteriores (S/)" valor="19800"/><Numero nombre="gratificaciones" titulo="Gratificaciones actuales/futuras separadas (S/)" valor="900"/><Numero nombre="extrasPagados" titulo="Extras ya pagados en este mes (S/)"/><Numero nombre="retenido" titulo="Quinta ya retenida este mes (S/)"/>
 <label className="text-sm sm:col-span-2">Retenciones de los {Math.max(0,mes-1)} meses anteriores (S/ por mes, separados por coma)<input key={periodo} className={campo} name="retenciones" defaultValue={Array.from({length:Math.max(0,mes-1)},()=>"0").join(",")} maxLength={1000}/></label>
 </fieldset>
 <details open className="rounded-xl border p-4"><summary className="font-semibold cursor-pointer">Parámetros normativos editables (verificar periodo)</summary><div className="mt-3 grid gap-3 sm:grid-cols-3"><Numero nombre="rmv" titulo="RMV (S/)" valor="1230"/><Numero nombre="uit" titulo="UIT (S/)" valor="5500"/><Numero nombre="extra1" titulo="Primeras dos horas, recargo (%)" valor="25"/><Numero nombre="extra2" titulo="Horas siguientes, recargo (%)" valor="35"/><Numero nombre="deduccion" titulo="Deducción anual quinta (S/)" valor="38500"/>
 <label className="text-sm">Topes acumulados de renta neta (S/)<input className={campo} name="topes" defaultValue="27500,110000,192500,247500" required/></label><label className="text-sm">Tasas marginales (%)<input className={campo} name="tasas" defaultValue="8,14,17,20,30" required/></label>
 </div><p className="text-xs mt-2 text-slate-600">Valores iniciales de referencia para diciembre 2026. Cambiar UIT requiere actualizar también deducción y topes. No se presume vigencia en otro periodo.</p></details>
 <label className="flex gap-2 text-sm"><input name="revisado" type="checkbox" required/> Confirmo que este es un caso anónimo de mes completo, con régimen, jornada, asistencia, derechos y parámetros revisados para simulación.</label>
 <button className="rounded-xl bg-indigo-700 px-5 py-3 text-white font-bold">Calcular y añadir caso</button>
 </form>
 {error&&<p role="alert" className="bg-rose-50 p-3 text-rose-900 rounded">{error}</p>}
 {ultimo&&<div className="space-y-3 border-t pt-4"><h3 className="font-bold">Caso {casos.length} · {ultimo.entrada.periodo} (no oficial)</h3><div className="grid gap-2 sm:grid-cols-3">{[["Bruto",ultimo.resultado.bruto],["Neto",ultimo.resultado.neto],["Costo directo",ultimo.resultado.costo],["Horas extra",ultimo.resultado.horasExtra],["Tardanzas",ultimo.resultado.descuentoTardanza],["Feriados",ultimo.resultado.feriados],["Pensión",ultimo.resultado.pension.total],["Quinta",ultimo.resultado.quinta],["Salud",ultimo.resultado.salud],["Otros descuentos",ultimo.resultado.otros],["Exceso quinta por revisar",ultimo.resultado.excesoQuinta]].map(([k,n])=><div key={String(k)} className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-600">{k}</p><p className="font-bold">{dinero(Number(n))}</p></div>)}</div>
 <h4 className="font-semibold">Asiento de devengo referencial · PCGE</h4><div className="overflow-auto"><table className="w-full text-sm text-left"><thead><tr><th>Cuenta</th><th>Concepto</th><th>Debe</th><th>Haber</th></tr></thead><tbody>{ultimo.asiento.map(x=><tr key={x.concepto} className="border-t"><td>{x.cuenta}</td><td className="py-2">{x.concepto}</td><td>{dinero(x.debe)}</td><td>{dinero(x.haber)}</td></tr>)}</tbody><tfoot><tr className="border-t font-bold"><td colSpan={2}>Total conciliado</td><td>{dinero(ultimo.resultado.costo)}</td><td>{dinero(ultimo.resultado.costo)}</td></tr></tfoot></table></div>
 <p className="text-xs text-slate-600">No incluye provisiones, destinos de gasto, pagos ni contrapartidas específicas de otros descuentos.</p>
 <div className="flex flex-wrap gap-2"><button className="border rounded-lg p-2" onClick={()=>{const r=ultimo.resultado;const bytes=boletaPDF({periodo:ultimo.entrada.periodo,trabajador:"Caso "+casos.length,empresa:"Escenario anonimo",bruto:r.bruto,pension:r.pension.total,quinta:r.quinta,otros:r.otros,salud:r.salud});descargar(new Blob([new Uint8Array(bytes)],{type:"application/pdf"}),"boleta-prueba.pdf");}}>Boleta PDF de prueba</button><button className="border rounded-lg p-2" onClick={()=>descargar(new Blob(["\uFEFF"+resumenCSV(casos)],{type:"text/csv;charset=utf-8"}),"casos-planilla.csv")}>Resumen CSV ({casos.length})</button><button className="border rounded-lg p-2" onClick={()=>descargar(new Blob([JSON.stringify(casos,null,2)],{type:"application/json"}),"evidencia-planilla.json")}>Evidencia completa JSON</button><button className="border rounded-lg p-2" onClick={()=>{C([]);E("");}}>Limpiar casos</button></div></div>}
 </section>;
}
