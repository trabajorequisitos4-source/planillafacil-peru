import {nomina,type NominaEntrada} from "./nomina.ts";
import {limitesMes} from "./periodo.ts";
export const VERSION_LAB="laboratorio-contable-v1";
export type Asiento={cuenta:string;concepto:string;debe:number;haber:number};
export function asientoNomina(e:NominaEntrada,r:ReturnType<typeof nomina>):Asiento[]{
 const filas:Asiento[]=[
  {cuenta:"621",concepto:"Remuneraciones devengadas",debe:r.bruto,haber:0},
  {cuenta:"627",concepto:"Aporte de salud empleador",debe:r.salud,haber:0},
  {cuenta:e.pension.sistema==="ONP"?"4032":"407",concepto:"Pensión por pagar",debe:0,haber:r.pension.total},
  {cuenta:"40173",concepto:"Renta de quinta categoría por pagar",debe:0,haber:r.quinta},
  {cuenta:e.salud==="ESSALUD"?"4031":"POR CLASIFICAR",concepto:"Salud por pagar",debe:0,haber:r.salud},
  {cuenta:"POR CLASIFICAR",concepto:"Otros descuentos: revisar naturaleza y contrapartida",debe:0,haber:r.otros},
  {cuenta:"411",concepto:"Remuneración neta por pagar",debe:0,haber:r.neto}
 ].filter(x=>x.debe!==0||x.haber!==0);
 const debe=filas.reduce((a,x)=>a+x.debe,0),haber=filas.reduce((a,x)=>a+x.haber,0);
 if(debe!==haber||debe!==r.costo||filas.some(x=>!Number.isSafeInteger(x.debe)||!Number.isSafeInteger(x.haber)||x.debe<0||x.haber<0))throw Error("Asiento no conciliado");
 return filas;
}
export function escenario(e:NominaEntrada){
 if(!e.tributacion.regla)throw Error("Escala fiscal explícita requerida");
 const resultado=nomina(e);
 return {version:VERSION_LAB,estado:"SIMULACION_NO_OFICIAL" as const,entrada:structuredClone(e),resultado,asiento:asientoNomina(e,resultado)};
}
export function centimos(s:string){
 if(!/^\d{1,8}(\.\d{1,2})?$/.test(s.trim()))throw Error("Importe o porcentaje inválido");
 return Math.round(Number(s)*100);
}
export function parseIncidencias(s:string,periodo:string){
 if(!limitesMes(periodo)||s.length>3000)throw Error("Periodo o incidencias inválidas");
 return s.split(/\r?\n/).filter(x=>x.trim()).map(linea=>{
  const [fecha,extra,tarde,...resto]=linea.split(",").map(x=>x.trim());
  if(resto.length||!fecha||!/^\d{1,4}$/.test(extra??"")||!/^\d{1,4}$/.test(tarde??""))throw Error("Usa fecha, minutos extra, minutos tarde por línea");
  return {fecha,extraMin:Number(extra),tardanzaMin:Number(tarde)};
 });
}
export type Caso=ReturnType<typeof escenario>;
export function resumenCSV(casos:Caso[]){
 const filas=[["caso","periodo","regimen","bruto","pension","quinta","otros","neto","salud","costo_directo","estado"]];
 const soles=(n:number)=>(n/100).toFixed(2);
 casos.forEach((c,i)=>{const r=c.resultado;filas.push([String(i+1),c.entrada.periodo,c.entrada.regimen,...[r.bruto,r.pension.total,r.quinta,r.otros,r.neto,r.salud,r.costo].map(soles),c.estado]);});
 return filas.map(f=>f.join(";")).join("\r\n")+"\r\n";
}
