import {calcularPension} from "./pension.ts";
import {limitesMes} from "./periodo.ts";
import {quinta,proyectarQuinta,type QuintaEntrada,type QuintaProyeccion} from "./quinta.ts";
type Pension=Parameters<typeof calcularPension>[0] extends infer T?T extends {bruto:number}?Omit<T,"bruto">:never:never;
export type NominaEntrada={
 periodo:string; // AAAA-MM, mismo año/mes que todas las incidencias y la quinta categoría.
 regimen:"MICRO_REMYPE"|"PEQUENA_REMYPE"|"GENERAL_728";remypeValidado:boolean;derechosRevisados:boolean;
 sueldo:number;rmv:number;jornadaMinutos:number;mesCompleto:boolean;asistenciaRevisada:boolean;
 dias: {fecha:string;extraMin:number;tardanzaMin:number}[];
 // Sólo feriados completos sin descanso sustitutorio; remuneración del feriado incluida en sueldo.
 feriadosSinDescanso:number;extra1Bp:number;extra2Bp:number;asignacionFamiliar:number;otrasRemuneraciones:number;
 pension:Pension;salud:"ESSALUD"|"SIS";essaludBp:number;sisAporte:number;
 tributacion:QuintaEntrada|QuintaProyeccion;otrosDescuentos:number;
};
export function nomina(e:NominaEntrada){
 const valido=(n:number,max=1e9)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
 const limites=limitesMes(e.periodo);
 if(!limites||Number(e.periodo.slice(5))!==e.tributacion.mes||!Array.isArray(e.dias))throw Error("Periodo y asistencia incompatibles");
 if(!["MICRO_REMYPE","PEQUENA_REMYPE","GENERAL_728"].includes(e.regimen)||!e.derechosRevisados||e.regimen!=="GENERAL_728"&&!e.remypeValidado||!e.mesCompleto||!e.asistenciaRevisada)throw Error("Falta validar régimen, derechos o asistencia; mes parcial requiere revisión");
 if(![e.sueldo,e.rmv,e.asignacionFamiliar,e.otrasRemuneraciones,e.sisAporte,e.otrosDescuentos].every(n=>valido(n))||e.rmv<=0||e.sueldo<e.rmv||!valido(e.jornadaMinutos,480)||e.jornadaMinutos<240||!valido(e.extra1Bp,10000)||e.extra1Bp<2500||!valido(e.extra2Bp,10000)||e.extra2Bp<3500||!valido(e.essaludBp,10000)||!valido(e.feriadosSinDescanso,31))throw Error("Bases o tasas inválidas");
 if(e.regimen!=="GENERAL_728"&&e.asignacionFamiliar!==0)throw Error("Asignación familiar especial requiere revisar derecho individual");
 if(e.salud!=="ESSALUD"&&!(e.salud==="SIS"&&e.regimen==="MICRO_REMYPE"))throw Error("Cobertura de salud no soportada");
 if(e.salud==="ESSALUD"&&e.essaludBp!==900||e.salud==="SIS"&&e.sisAporte<=0)throw Error("Aporte de salud no validado");
 const base=e.sueldo+e.asignacionFamiliar;
 const porMinuto=base/30/e.jornadaMinutos;
 const fechas=new Set<string>();let extra=0,tardanza=0;
 if(e.dias.length>Number(limites.fin.slice(-2)))throw Error("Asistencia excede días reales del mes");
 for(const d of e.dias){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(d.fecha)||d.fecha<limites.inicio||d.fecha>limites.fin||fechas.has(d.fecha)||!valido(d.extraMin,960)||!valido(d.tardanzaMin,e.jornadaMinutos))throw Error("Incidencia inválida o duplicada");
  fechas.add(d.fecha);
  extra+=porMinuto*(Math.min(d.extraMin,120)*(10000+e.extra1Bp)+Math.max(0,d.extraMin-120)*(10000+e.extra2Bp))/10000;
  tardanza+=porMinuto*d.tardanzaMin;
 }
 const horasExtra=Math.round(extra),descuentoTardanza=Math.round(tardanza),feriados=Math.round(base/30*2*e.feriadosSinDescanso);
 const bruto=base+horasExtra+feriados+e.otrasRemuneraciones-descuentoTardanza;
 if(!valido(bruto)||bruto<=0)throw Error("Remuneración resultante inválida");
 // Alcance: exclusivamente conceptos remunerativos afectos, sin subsidios ni EPS.
 const pension=calcularPension({...e.pension,bruto} as Parameters<typeof calcularPension>[0]);
 const salud=e.salud==="ESSALUD"?Math.round(Math.max(bruto,e.rmv)*e.essaludBp/10000):e.sisAporte;
 if("proyeccionOrdinaria" in e.tributacion&&e.tributacion.proyeccionOrdinaria+e.tributacion.extraordinarioMes<bruto)throw Error("Proyección anual inferior a remuneración");
 const q="ingresosPrevios" in e.tributacion?proyectarQuinta(e.tributacion,base,bruto):quinta(e.tributacion);
 const descuentos=pension.total+q.retencion+e.otrosDescuentos;
 if(descuentos>bruto)throw Error("Descuentos exceden ingresos");
 return {sueldo:e.sueldo,asignacion:e.asignacionFamiliar,horasExtra,feriados,descuentoTardanza,bruto,pension,quinta:q.retencion,excesoQuinta:q.exceso,otros:e.otrosDescuentos,descuentos,neto:bruto-descuentos,salud,costo:bruto+salud};
}
