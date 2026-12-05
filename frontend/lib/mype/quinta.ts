// Importes en céntimos. Proyecciones y acumulados deben provenir de registros conciliados.
export function impuestoAnualQuinta(gravado:number,uit:number){
 if(!Number.isSafeInteger(gravado)||gravado<0||gravado>1e11||!Number.isSafeInteger(uit)||uit<=0||uit>1e7)throw Error("Base tributaria o UIT inválida");
 let saldo=Math.max(0,gravado-7*uit),impuesto=0;
 for(const [limite,bp] of [[5,800],[15,1400],[15,1700],[10,2000],[Infinity,3000]]){const tramo=Math.min(saldo,limite*uit);impuesto+=tramo*bp;saldo-=tramo;}
 return Math.round(impuesto/10000);
}
export type QuintaEntrada={mes:number;uit:number;proyeccionOrdinaria:number;extraordinarioMes:number;retencionesPrevias:number[]};
export function quinta(e:QuintaEntrada){
 if(!Number.isInteger(e.mes)||e.mes<1||e.mes>12||e.retencionesPrevias.length!==e.mes-1||e.retencionesPrevias.some(n=>!Number.isSafeInteger(n)||n<0||n>1e9)||!Number.isSafeInteger(e.extraordinarioMes)||e.extraordinarioMes<0||e.extraordinarioMes>1e9)throw Error("Historial tributario incompleto");
 const ordinario=impuestoAnualQuinta(e.proyeccionOrdinaria,e.uit);
 const total=impuestoAnualQuinta(e.proyeccionOrdinaria+e.extraordinarioMes,e.uit);
 const corte=e.mes<=3?0:e.mes===4?3:e.mes<=7?4:e.mes===8?7:e.mes<=11?8:11;
 const divisor=e.mes<=3?12:e.mes===4?9:e.mes<=7?8:e.mes===8?5:e.mes<=11?4:1;
 const retenido=e.retencionesPrevias.slice(0,corte).reduce((a,b)=>a+b,0);
 // Diciembre: ingresos reales gravados del ejercicio completos, extraordinarios no duplicados.
 const ajuste=e.mes===12?total-retenido:Math.max(0,Math.round((ordinario-retenido)/divisor))+total-ordinario;
 return {impuestoAnual:total,retencion:Math.max(0,ajuste),exceso:e.mes===12?Math.max(0,-ajuste):0};
}
