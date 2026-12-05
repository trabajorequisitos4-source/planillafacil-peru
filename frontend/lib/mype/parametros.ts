export type Parametro = {codigo:string;alcance:string;estado:string;valor:number|string;vigencia_desde:string;vigencia_hasta:string|null;fuente_url:string|null};
export function parametroVigente(filas:Parametro[],codigo:string,alcance:string,inicio:string,fin:string){
 const candidatos=filas.filter(p=>p.codigo===codigo&&p.alcance===alcance&&p.estado==="APROBADO"&&p.vigencia_desde<=fin&&(!p.vigencia_hasta||p.vigencia_hasta>inicio));
 if(candidatos.length!==1)throw Error("Parámetro ausente o ambiguo: "+codigo);
 const p=candidatos[0];
 if(p.vigencia_desde>inicio||(p.vigencia_hasta&&p.vigencia_hasta<=fin)||(typeof p.valor==='string'&&!/^\d+(\.\d+)?$/.test(p.valor))||!Number.isFinite(Number(p.valor))||Number(p.valor)<0||!p.fuente_url?.startsWith("https://"))throw Error("Parámetro incompleto: "+codigo);
 return Number(p.valor);
}
