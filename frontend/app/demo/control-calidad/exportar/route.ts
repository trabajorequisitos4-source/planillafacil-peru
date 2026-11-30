import { NextRequest, NextResponse } from "next/server";
import { createClient } from "../../../../lib/supabase/server";

type Control={
 codigo:string;grupo:string;estado:string;valor:number;
 detalle:string;bloquea_emision:boolean;
};
const CABECERAS=[
 "Periodo","Control","Grupo","Resultado","Cantidad",
 "Detalle","Bloquea emision","Advertencia",
];

// Protección contra fórmulas en hojas de cálculo; no convertir números reales
// en texto por el prefijo negativo.
function csvCelda(valor:string|number,indice:number){
 let texto=String(valor);
 if(indice===4 && /^-?\d+$/.test(texto)){
  return '"'+texto+'"';
 }
 if(/^[\s\u0000-\u001f]*[=+@-]/u.test(texto)
   || /^[\u0000-\u001f]/u.test(texto)){
  texto="'"+texto;
 }
 return '"'+texto.replaceAll('"','""')+'"';
}
export async function GET(request:NextRequest){
 const periodo=request.nextUrl.searchParams.get("periodo")??"";
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(periodo)){
  return NextResponse.json({error:"Periodo inválido"},{status:400});
 }
 const supabase=await createClient();
 const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user){
  return NextResponse.json({error:"Inicia sesión"},{status:401,
   headers:{"Cache-Control":"no-store"}});
 }
 const {data,error}=await supabase.rpc("control_calidad_planilla_demo",{
  p_periodo:`${periodo}-01`,
 });
 if(error||!data||data.length!==10){
  return NextResponse.json({error:"Diagnóstico no disponible para esta demostración"},
   {status:422,headers:{"Cache-Control":"no-store"}});
 }
 const filas=(data as Control[]).map(c=>[
  periodo,c.codigo,c.grupo,c.estado,c.valor,c.detalle,
  c.bloquea_emision?"SI":"NO",
  "DIAGNOSTICO DEMO - NO AUTORIZA PAGOS NI DESCUENTOS",
 ]);
 const contenido="\uFEFF"+[CABECERAS,...filas]
  .map(f=>f.map((v,i)=>csvCelda(v,i)).join(";")).join("\r\n")+"\r\n";
 return new NextResponse(contenido,{
  status:200,
  headers:{
   "Content-Type":"text/csv; charset=utf-8",
   "Content-Disposition":`attachment; filename="control-calidad-planilla-${periodo}.csv"`,
   "Cache-Control":"private, no-store, max-age=0",
   "X-Content-Type-Options":"nosniff",
   "Referrer-Policy":"no-referrer",
  },
 });
}
