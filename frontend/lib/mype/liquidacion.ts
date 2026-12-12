// Importes en céntimos, periodos y bases computables revisados por contador.
// No sustituye registro de asistencia, cese, depósitos ni retenciones tributarias.
export type Regimen = "MICRO_REMYPE" | "PEQUENA_REMYPE" | "GENERAL_728";
export type EntradaLiquidacion = {
 regimen:Regimen; mesServicioCompleto:boolean; jornadaMinimaValidada:boolean; baseCTS:number; baseGrati:number; baseVac:number;
 mesesCTS:number; diasCTS:number; mesesGrati:number;
 mesesVacTruncas:number; diasVacTruncas:number; diasVacPendientes:number;
 // saldo del límite legal CTS calculado con historial, solo pequeña REMYPE
 saldoTopeCTS:number; salud:"ESSALUD"|"EPS"|"SIS";
 sueldoPendiente:number; otrosHaberes:number; descuentos:number;
};
export function liquidar(e:EntradaLiquidacion){
 const entero=(n:number,max:number)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
 if(!["MICRO_REMYPE","PEQUENA_REMYPE","GENERAL_728"].includes(e.regimen))throw Error("Régimen no soportado");
 if(![e.baseCTS,e.baseGrati,e.baseVac,e.saldoTopeCTS,e.sueldoPendiente,e.otrosHaberes,e.descuentos].every(n=>entero(n,1e9)))throw Error("Importe inválido");
 if(!entero(e.mesesCTS,6)||!entero(e.diasCTS,29)||e.mesesCTS===6&&e.diasCTS!==0||!entero(e.mesesGrati,6)||!entero(e.mesesVacTruncas,11)||!entero(e.diasVacTruncas,29)||!entero(e.diasVacPendientes,365))throw Error("Periodo inválido");
 if(typeof e.mesServicioCompleto!=="boolean"||e.jornadaMinimaValidada!==true)throw Error("Revisar tiempo de servicios y jornada");
 if(!e.mesServicioCompleto&&(e.mesesCTS>0||e.mesesGrati>0||e.mesesVacTruncas>0||e.diasVacPendientes>0))throw Error("Saldos incompatibles con menos de un mes de servicio");
 const micro=e.regimen==="MICRO_REMYPE",pequena=e.regimen==="PEQUENA_REMYPE";
 if(!["ESSALUD","EPS","SIS"].includes(e.salud)||!micro&&e.salud==="SIS")throw Error("Cobertura no compatible con este escenario");
 const factor=micro?0:pequena?0.5:1;
 const ctsCalculada=!e.mesServicioCompleto?0:Math.round(e.baseCTS*factor*(e.mesesCTS/12+e.diasCTS/360));
 const cts=pequena?Math.min(ctsCalculada,e.saldoTopeCTS):ctsCalculada;
 const gratificacion=!e.mesServicioCompleto?0:Math.round(e.baseGrati*factor*e.mesesGrati/6);
 const bonificacion=Math.round(gratificacion*(e.salud==="EPS"?675:e.salud==="ESSALUD"?900:0)/10000);
 const vacacionesPendientes=Math.round(e.baseVac*e.diasVacPendientes/30);
 const vacacionesTruncas=!e.mesServicioCompleto?0:Math.round(e.baseVac*(micro||pequena?0.5:1)*(e.mesesVacTruncas/12+e.diasVacTruncas/360));
 const bruto=cts+gratificacion+bonificacion+vacacionesPendientes+vacacionesTruncas+e.sueldoPendiente+e.otrosHaberes;
 if(e.descuentos>bruto)throw Error("Descuentos exceden total");
 return {cts,gratificacion,bonificacion,vacacionesPendientes,vacacionesTruncas,sueldoPendiente:e.sueldoPendiente,otrosHaberes:e.otrosHaberes,bruto,descuentos:e.descuentos,neto:bruto-e.descuentos};
}
