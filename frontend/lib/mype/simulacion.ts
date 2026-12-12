// Simulación aritmética: tasas explícitas, no parámetros legales predeterminados.
export type Entrada = { brutoCentimos: number; pensionBp: number; saludBp: number; quintaCentimos: number; otrosDescuentosCentimos: number };
export function simular(e: Entrada) {
 const {brutoCentimos:b,pensionBp:p,saludBp:s,quintaCentimos:q,otrosDescuentosCentimos:o}=e;
 if (![b,p,s,q,o].every(Number.isSafeInteger)||b<=0||b>1000000000||p<0||p>10000||s<0||s>10000||q<0||o<0||q>b||o>b) throw new Error('Datos inválidos');
 const pension=Math.round(b*p/10000), salud=Math.round(b*s/10000);
 const descuentos=pension+q+o;
 if(descuentos>b) throw new Error('Descuentos exceden ingresos');
 return {bruto:b,pension,salud,quinta:q,otros:o,descuentos,neto:b-descuentos,costo:b+salud};
}
