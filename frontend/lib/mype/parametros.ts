export type Parametro = {codigo:string;alcance:string;estado:string;valor:number|string;vigencia_desde:string;vigencia_hasta:string|null;fuente_url:string|null};
export function seleccionarParametroVigente<T extends Parametro>(filas:T[],codigo:string,alcance:string,inicio:string,fin:string): {parametro:T;valor:number} {
 const candidatos=filas.filter(p=>p.codigo===codigo&&p.alcance===alcance&&p.estado==="APROBADO"&&p.vigencia_desde<=fin&&(!p.vigencia_hasta||p.vigencia_hasta>inicio));
 if(candidatos.length!==1)throw Error("Parámetro ausente o ambiguo: "+codigo);
 const p=candidatos[0];
 let fuenteValida=false;
 try {
   const url=new URL(p.fuente_url??"");
   fuenteValida=url.protocol==="https:"&&Boolean(url.hostname)&&!url.username&&!url.password;
 } catch { /* fuente ausente o inválida */ }
 const valor=Number(p.valor);
 if(p.vigencia_desde>inicio||(p.vigencia_hasta&&p.vigencia_hasta<=fin)||(typeof p.valor!=="number"&&(typeof p.valor!=="string"||!/^\d+(\.\d+)?$/.test(p.valor)))||!Number.isFinite(valor)||valor<0||!fuenteValida)throw Error("Parámetro incompleto: "+codigo);
 return {parametro:p,valor};
}
export function parametroVigente(filas:Parametro[],codigo:string,alcance:string,inicio:string,fin:string){
 return seleccionarParametroVigente(filas,codigo,alcance,inicio,fin).valor;
}
