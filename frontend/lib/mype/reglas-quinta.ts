import {seleccionarParametroVigente,type Parametro} from "./parametros.ts";
import type {ReglaQuinta} from "./quinta.ts";
export const codigosQuinta=["QUINTA_DEDUCCION","QUINTA_TOPE_1","QUINTA_TOPE_2","QUINTA_TOPE_3","QUINTA_TOPE_4","QUINTA_TASA_1","QUINTA_TASA_2","QUINTA_TASA_3","QUINTA_TASA_4","QUINTA_TASA_5"];
export function reglaQuintaVersionada(filas:(Parametro&{id_version:string})[],inicio:string,fin:string):{regla:ReglaQuinta;versiones:string[]} {
 const versiones:string[]=[];
 const valor=(codigo:string,multiplicador:number)=>{
  const x=seleccionarParametroVigente(filas,codigo,"GENERAL",inicio,fin);
  versiones.push(x.parametro.id_version);
  const n=Math.round(x.valor*multiplicador);
  if(!Number.isSafeInteger(n)||Math.abs(x.valor*multiplicador-n)>0.000001)throw Error("Precisión normativa inválida");
  return n;
 };
 return {regla:{deduccion:valor(codigosQuinta[0],100),topes:codigosQuinta.slice(1,5).map(c=>valor(c,100)),tasasBp:codigosQuinta.slice(5).map(c=>valor(c,100))},versiones};
}
