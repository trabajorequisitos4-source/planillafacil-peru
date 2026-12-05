// Tasas en puntos básicos, importes en céntimos. No contiene tasas legales fijas.
type Entrada = { bruto:number; sistema:"ONP"; tasa:number } | { bruto:number; sistema:"AFP"; aporte:number; comisionFlujo:number; prima:number; topeSeguro:number };
export function calcularPension(e:Entrada){
 const entero=(n:number,max:number)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
 if(!entero(e.bruto,1000000000)||e.bruto===0)throw Error("Remuneración inválida");
 const tasa=(n:number)=>{if(!entero(n,10000))throw Error("Tasa inválida");return n;};
 const calcular=(base:number,t:number)=>Math.round(base*tasa(t)/10000);
 let aporte=0,comision=0,seguro=0;
 if(e.sistema==="ONP") aporte=calcular(e.bruto,e.tasa);
 else if(e.sistema==="AFP"){
   if(!entero(e.topeSeguro,1000000000)||e.topeSeguro===0)throw Error("Tope de seguro inválido");
   aporte=calcular(e.bruto,e.aporte);
   comision=calcular(e.bruto,e.comisionFlujo);
   seguro=calcular(Math.min(e.bruto,e.topeSeguro),e.prima);
 }else throw Error("Sistema pensionario no soportado");
 const total=aporte+comision+seguro;
 if(total>e.bruto)throw Error("Descuento pensionario excede remuneración");
 return {aporte,comision,seguro,total};
}
