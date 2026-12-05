"use client";
import {useActionState,useState} from "react";
import {calcularNominaEmpresarial} from "./nomina-actions";
import {boletaPDF} from "../../../../lib/mype/boleta";
const dinero=(n:number)=>new Intl.NumberFormat("es-PE",{style:"currency",currency:"PEN"}).format(n/100);
export default function NominaIntegrada({empresa,periodo,trabajadores,persistencia}:{empresa:string;periodo:string;trabajadores:{id:string;nombre:string}[];persistencia:boolean}){
 const [estado,accion,pendiente]=useActionState(calcularNominaEmpresarial,{});
 const [modificado,M]=useState(false);
 const [salud,S]=useState("ESSALUD");
 const mes=Number(periodo.slice(5));
 const retenciones=Array.from({length:Math.max(0,mes-1)},()=> "0").join(",");
 return <section className="space-y-4 rounded-2xl border bg-white p-5">
 <h2 className="text-xl font-bold">Nómina integrada del trabajador</h2>
 <p className="text-sm text-slate-700">Borrador mensual con sueldo e historial reales y tasas aprobadas de Supabase. No permite cerrar ni pagar una planilla oficial. No contempla ingresos parciales, subsidios, EPS, cese ni gratificaciones pagadas en esta misma nómina. Para esos casos se requiere revisión especializada.</p>
 {trabajadores.length===0?<p>No hay trabajadores en el periodo seleccionado.</p>:<form action={accion} onSubmit={()=>M(false)} onChange={()=>M(true)} className="space-y-4">
 <input type="hidden" name="empresa" value={empresa}/><input type="hidden" name="periodo" value={periodo}/>
 <label className="block font-medium">Trabajador<select name="trabajador" required className="block w-full border rounded p-2"><option value="">Seleccione trabajador</option>{trabajadores.map(t=><option key={t.id} value={t.id}>{t.nombre}</option>)}</select></label>
 <p>Periodo: <strong>{periodo}</strong>. Pensión y sueldo se leen del historial registrado.</p>
 <fieldset className="grid gap-3 sm:grid-cols-2"><legend className="font-semibold mb-2">Asistencia y remuneraciones afectas</legend>
 <label>Jornada ordinaria diaria (minutos)<input className="block w-full border p-2 rounded" name="jornada" type="number" min={240} max={480} defaultValue="480" required/></label>
 <label>Feriados completos sin descanso sustitutorio<input className="block w-full border p-2 rounded" name="feriados" type="number" min="0" max="31" defaultValue="0" required/></label>
 <label><input type="checkbox" name="asignacion"/> Asignación familiar legal acreditada (régimen general; cálculo automático)</label>
 <label>Otros haberes afectos a pensión, salud y quinta (S/)<input className="block w-full border p-2 rounded" name="otrosHaberes" type="number" min="0" step="0.01" defaultValue="0" required/></label>
 <label className="sm:col-span-2">Incidencias por día: fecha, minutos extra, minutos tarde<textarea className="block w-full border p-2 rounded" name="incidencias" maxLength={2000} rows={3} placeholder={periodo+"-03,180,15"}/><span className="text-xs">Una fila por día, solo incidencias de jornada ordinaria. No incluir feriados ni ausencias completas.</span></label>
 </fieldset>
 <fieldset className="grid gap-3 sm:grid-cols-2"><legend className="font-semibold mb-2">Salud e impuesto</legend>
 <label>Cobertura acreditada<select name="salud" value={salud} onChange={e=>S(e.target.value)} className="block w-full border p-2 rounded"><option value="ESSALUD">EsSalud regular</option><option value="SIS">SIS microempresa</option></select></label>
 {salud==="SIS"&&<label>Aporte SIS verificado (S/)<input name="sis" className="block w-full border p-2 rounded" type="number" min="0.01" step="0.01" required/></label>}
 <label>Ingresos gravados de meses anteriores del año (S/)<input name="ingresosPrevios" type="number" min="0" step="0.01" required className="block w-full border p-2 rounded" defaultValue={mes===1?"0":""}/></label>
 <label>Gratificaciones ordinarias del mes actual y siguientes, pagadas o previstas por separado (S/)<input name="gratificacionesRestantes" type="number" min="0" step="0.01" required className="block w-full border p-2 rounded"/><span className="text-xs">En diciembre solo las efectivamente abonadas en el mes, no las de meses anteriores.</span></label>
 <label>Extras gravados ya abonados este mes, no incluidos en el bruto (S/)<input name="extrasYaPagadosMes" type="number" min="0" step="0.01" required className="block w-full border p-2 rounded"/></label>
 <label>Retención de quinta ya efectuada este mismo mes (S/)<input name="retenidoEsteMes" type="number" min="0" step="0.01" required className="block w-full border p-2 rounded"/></label>
 <label className="sm:col-span-2">Retenciones previas por mes, en soles, separadas por comas<input name="retenciones" className="block w-full border p-2 rounded" placeholder={retenciones} required={mes>1} maxLength={2000}/><span className="text-xs">Debe consignar cada uno de los {Math.max(0,mes-1)} meses anteriores, incluso cuando la retención sea cero.</span></label>
 <label>Otros descuentos acreditados (S/)<input name="descuentos" type="number" min="0" step="0.01" defaultValue="0" required className="block w-full border p-2 rounded"/></label>
 </fieldset>
 <fieldset className="grid gap-2"><legend className="font-semibold mb-2">Validación del borrador</legend>
 <label><input type="checkbox" name="remype"/> Verifiqué REMYPE cuando corresponde al trabajador.</label>
 <label><input type="checkbox" name="derechos" required/> Revisé derechos adquiridos, asignación familiar, historial tributario y que el periodo no contiene pagos extraordinarios por liquidar.</label>
 <label><input type="checkbox" name="asistencia" required/> Verifiqué jornada, asistencia y que no hay ausencias, subsidios, compensaciones u otras incidencias sin registrar.</label></fieldset>
 <div className="flex flex-wrap gap-2"><button name="accion" value="calcular" disabled={pendiente} className="rounded bg-slate-900 px-4 py-2 text-white disabled:opacity-50">{pendiente?"Calculando...":"Calcular borrador integrado"}</button>{persistencia&&<button name="accion" value="guardar" disabled={pendiente} className="rounded border px-4 py-2">Guardar entrada revisada</button>}</div>{!persistencia&&<p className="text-xs text-slate-600">Almacenamiento de borradores todavía no habilitado en esta base de datos.</p>}
 </form>}
 {!modificado&&estado.error&&<p role="alert" className="rounded bg-amber-50 p-3 text-amber-900">{estado.error}</p>}
 {!modificado&&!pendiente&&estado.resultado&&<div className="space-y-2 rounded bg-slate-50 p-4"><h3 className="font-semibold">Resultado del cálculo en servidor (no oficial)</h3><dl>
 {([["Sueldo",estado.resultado.sueldo],["Asignación familiar",estado.resultado.asignacion],["Horas extras",estado.resultado.horasExtra],["Feriados",estado.resultado.feriados],["Tardanzas",estado.resultado.descuentoTardanza],["Bruto",estado.resultado.bruto],["Pensión",estado.resultado.pension.total],["Quinta",estado.resultado.quinta],["Exceso de quinta por revisar",estado.resultado.excesoQuinta],["Otros descuentos",estado.resultado.otros],["Neto",estado.resultado.neto],["Salud empleador",estado.resultado.salud],["Costo directo",estado.resultado.costo]] as [string,number][]).map(([k,v])=><div key={k} className="flex justify-between border-b py-2"><dt>{k}</dt><dd>{dinero(v)}</dd></div>)}</dl>{estado.aviso&&<p role="alert">{estado.aviso}</p>}{estado.revision&&<p>Entrada guardada: revisión {estado.revision}. No es una planilla cerrada.</p>}{estado.documento&&<button type="button" className="rounded border px-3 py-2" onClick={()=>{const r=estado.resultado,d=estado.documento;if(!r||!d)return;try{const pdf=boletaPDF({...d,empresa:d.empresa.slice(0,65),trabajador:d.trabajador.slice(0,65),bruto:r.bruto,pension:r.pension.total,quinta:r.quinta,otros:r.otros,salud:r.salud});const url=URL.createObjectURL(new Blob([new Uint8Array(pdf)],{type:"application/pdf"}));const a=document.createElement("a");a.href=url;a.download="borrador-nomina-"+d.periodo+".pdf";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch{window.alert("No se pudo generar el PDF de borrador.");}}}>Descargar PDF del resultado (no oficial)</button>}<details><summary>Versiones de parámetros utilizadas</summary><ul>{estado.versiones?.map((v,i)=><li key={v+i}>{v}</li>)}</ul></details></div>}
 </section>;
}
