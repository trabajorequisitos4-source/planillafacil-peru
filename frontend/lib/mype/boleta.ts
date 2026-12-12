export type Boleta = {periodo:string;trabajador:string;empresa:string;bruto:number;pension:number;quinta:number;otros:number;salud:number};
const moneda=(n:number)=>"S/ "+(n/100).toFixed(2);
function literal(s:string){return s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^\x20-\x7e]/g,"?").replace(/([\\()])/g,"\\$1");}
export function boletaPDF(b:Boleta):Uint8Array{
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(b.periodo)||!b.trabajador.trim()||!b.empresa.trim()||b.trabajador.length>65||b.empresa.length>65)throw Error("Datos de boleta inválidos");
 if(![b.bruto,b.pension,b.quinta,b.otros,b.salud].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=1e9)||b.pension+b.quinta+b.otros>b.bruto)throw Error("Importes inválidos");
 const lineas=["PLANILLAFACIL PERU | BOLETA DE SIMULACION","NO VALIDA COMO COMPROBANTE OFICIAL","Periodo: "+b.periodo,"Empresa: "+b.empresa,"Trabajador: "+b.trabajador,"","Ingresos: "+moneda(b.bruto),"Pension: "+moneda(b.pension),"Quinta categoria: "+moneda(b.quinta),"Otros descuentos: "+moneda(b.otros),"Neto estimado: "+moneda(b.bruto-b.pension-b.quinta-b.otros),"","Salud (aporte empleador): "+moneda(b.salud),"Costo estimado: "+moneda(b.bruto+b.salud),"","Documento ficticio. No acredita pago ni retencion."];
 const stream="BT /F1 12 Tf 48 785 Td 19 TL "+lineas.map((s,i)=>(i?"T* ":"")+"("+literal(s)+") Tj").join("\n")+" ET\n";
 const objs=["<< /Type /Catalog /Pages 2 0 R >>","<< /Type /Pages /Kids [3 0 R] /Count 1 >>","<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>","<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>","<< /Length "+stream.length+" >>\nstream\n"+stream+"endstream"];
 let pdf="%PDF-1.4\n";const offsets=[0];for(const [i,obj] of objs.entries()){offsets.push(pdf.length);pdf+=(i+1)+" 0 obj\n"+obj+"\nendobj\n";}const xref=pdf.length;
 pdf+="xref\n0 6\n0000000000 65535 f \n"+offsets.slice(1).map(n=>String(n).padStart(10,"0")+" 00000 n \n").join("")+"trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF\n";
 return new TextEncoder().encode(pdf);
}
