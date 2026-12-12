// Validación local de formato; jamás equivale a consulta SUNAT o RENIEC.
export function rucFormatoValido(ruc:string):boolean {
 if(!/^(10|15|16|17|20)\d{9}$/.test(ruc))return false;
 const pesos=[5,4,3,2,7,6,5,4,3,2];
 const suma=pesos.reduce((a,p,i)=>a+p*Number(ruc[i]),0);
 const dv=(11-suma%11)%10;
 return dv===Number(ruc[10]);
}
export function documentoFormatoValido(tipo:string,numero:string):boolean {
 return tipo==="DNI"?/^\d{8}$/.test(numero):["CE","PAS"].includes(tipo)&&/^[A-Z0-9]{6,12}$/.test(numero);
}
