// Previsualización exclusivamente. Las bases y reglas deben validarse legalmente antes de usarse.
type Entrada={baseCTS:number;baseGratificacion:number;baseVacaciones:number;mesesCTS:number;diasCTS:number;mesesGratificacion:number;diasVacacionesPendientes:number;factorCTS:number;factorGratificacion:number;bonificacionBp:number};
export function beneficios(e:Entrada){
 const montos=[e.baseCTS,e.baseGratificacion,e.baseVacaciones];
 if(montos.some(n=>!Number.isSafeInteger(n)||n<0||n>1e9))throw Error("Base inválida");
 const rango=(n:number,max:number)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
 if(!rango(e.mesesCTS,6)||!rango(e.diasCTS,29)||e.mesesCTS===6&&e.diasCTS>0||!rango(e.mesesGratificacion,6)||!rango(e.diasVacacionesPendientes,365)||!rango(e.bonificacionBp,10000)||![0,0.5,1].includes(e.factorCTS)||![0,0.5,1].includes(e.factorGratificacion))throw Error("Regla o periodo inválido");
 const cts=Math.round(e.baseCTS*e.factorCTS*(e.mesesCTS/12+e.diasCTS/360));
 const gratificacion=Math.round(e.baseGratificacion*e.factorGratificacion*e.mesesGratificacion/6);
 const bonificacion=Math.round(gratificacion*e.bonificacionBp/10000);
 const vacaciones=Math.round(e.baseVacaciones*e.diasVacacionesPendientes/30);
 return {cts,gratificacion,bonificacion,vacaciones,total:cts+gratificacion+bonificacion+vacaciones};
}
