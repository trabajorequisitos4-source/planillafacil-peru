// Importes en céntimos. Proyecciones y acumulados deben provenir de registros conciliados.
export type ReglaQuinta={deduccion:number;topes:number[];tasasBp:number[]};
// Referencia histórica para simulaciones explícitas; el flujo empresarial exige versiones aprobadas.
export function reglaQuintaReferencia(uit:number):ReglaQuinta {
 return {deduccion:7*uit,topes:[5,20,35,45].map(x=>x*uit),tasasBp:[800,1400,1700,2000,3000]};
}
export function impuestoAnualQuinta(gravado:number,uit:number,regla:ReglaQuinta=reglaQuintaReferencia(uit)){
 if(!Number.isSafeInteger(gravado)||gravado<0||gravado>1e11||!Number.isSafeInteger(uit)||uit<=0||uit>1e7)throw Error("Base tributaria o UIT inválida");
 const valido=(x:number)=>Number.isSafeInteger(x)&&x>=0&&x<=1e11;
 if(!valido(regla.deduccion)||!Array.isArray(regla.topes)||!Array.isArray(regla.tasasBp)||regla.topes.length>20||regla.tasasBp.length!==regla.topes.length+1||regla.topes.some((x,i)=>!valido(x)||x<=(regla.topes[i-1]??0))||regla.tasasBp.some((x,i)=>!Number.isSafeInteger(x)||x<0||x>10000||x<(regla.tasasBp[i-1]??0)))throw Error("Escala tributaria inválida");
 let saldo=Math.max(0,gravado-regla.deduccion),impuesto=0,previo=0;
 for(let i=0;i<regla.tasasBp.length;i++){
  const tope=regla.topes[i]??Infinity;
  const tramo=Math.min(saldo,tope-previo);
  impuesto+=tramo*regla.tasasBp[i];saldo-=tramo;previo=tope;
 }
 return Math.round(impuesto/10000);
}
export type QuintaEntrada={mes:number;uit:number;proyeccionOrdinaria:number;extraordinarioMes:number;retencionesPrevias:number[];retenidoEsteMes?:number;regla?:ReglaQuinta};
export function quinta(e:QuintaEntrada){
 if(!Number.isInteger(e.mes)||e.mes<1||e.mes>12||e.retencionesPrevias.length!==e.mes-1||e.retencionesPrevias.some(n=>!Number.isSafeInteger(n)||n<0||n>1e9)||!Number.isSafeInteger(e.extraordinarioMes)||e.extraordinarioMes<0||e.extraordinarioMes>1e9)throw Error("Historial tributario incompleto");
 const retenidoActual=e.retenidoEsteMes??0;
 if(!Number.isSafeInteger(retenidoActual)||retenidoActual<0||retenidoActual>1e9)throw Error("Retención del mes inválida");
 const ordinario=impuestoAnualQuinta(e.proyeccionOrdinaria,e.uit,e.regla);
 const total=impuestoAnualQuinta(e.proyeccionOrdinaria+e.extraordinarioMes,e.uit,e.regla);
 const corte=e.mes<=3?0:e.mes===4?3:e.mes<=7?4:e.mes===8?7:e.mes<=11?8:11;
 const divisor=e.mes<=3?12:e.mes===4?9:e.mes<=7?8:e.mes===8?5:e.mes<=11?4:1;
 const retenido=e.retencionesPrevias.slice(0,corte).reduce((a,b)=>a+b,0);
 // Diciembre: ingresos reales gravados del ejercicio completos, extraordinarios no duplicados.
 const ajuste=(e.mes===12?total-retenido:Math.max(0,Math.round((ordinario-retenido)/divisor))+total-ordinario)-retenidoActual;
 return {impuestoAnual:total,retencion:Math.max(0,ajuste),exceso:e.mes===12?Math.max(0,-ajuste):0};
}

// Alcance: sueldo fijo, gratificaciones ordinarias separadas y extras ya abonados.
// En diciembre no se proyectan remuneraciones futuras; se usan ingresos reales.
export type QuintaProyeccion = {mes:number;uit:number;ingresosPrevios:number;gratificacionesRestantes:number;extrasYaPagadosMes:number;retencionesPrevias:number[];retenidoEsteMes:number;regla?:ReglaQuinta};
export function proyectarQuinta(e:QuintaProyeccion,ordinaria:number,bruto:number){
 if(!Number.isInteger(e.mes)||e.mes<1||e.mes>12||![e.ingresosPrevios,e.gratificacionesRestantes,e.extrasYaPagadosMes,ordinaria,bruto].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=1e10)||e.mes===1&&e.ingresosPrevios!==0)throw Error("Ingresos acumulados inválidos");
 return quinta({mes:e.mes,uit:e.uit,proyeccionOrdinaria:e.ingresosPrevios+bruto+ordinaria*(12-e.mes)+e.gratificacionesRestantes,extraordinarioMes:e.extrasYaPagadosMes,retencionesPrevias:e.retencionesPrevias,retenidoEsteMes:e.retenidoEsteMes,regla:e.regla});
}
