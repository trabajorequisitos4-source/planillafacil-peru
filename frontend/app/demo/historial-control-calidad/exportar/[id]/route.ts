import { NextRequest, NextResponse } from "next/server";
import { createClient } from "../../../../../lib/supabase/server";

type Control={
 codigo:string;grupo:string;estado:string;valor:number;detalle:string;bloquea_emision:boolean;
};
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const COLUMNAS=["Periodo","Captura","Control","Grupo","Resultado","Cantidad",
 "Detalle","Bloquea emision","Nota"];
function celda(input:string|number,col:number){
 let text=String(input);
 if(col===5 && /^-?\d+$/.test(text))return '"'+text+'"';
 if(/^[\s\u0000-\u001f]*[=+@-]/u.test(text)
  || /^[\u0000-\u001f]/u.test(text))text="'"+text;
 return '"'+text.replaceAll('"','""')+'"';
}
export async function GET(
 _req:NextRequest,
 {params}:{params:Promise<{id:string}>}
){
 const {id}=await params;
 if(!UUID.test(id))return NextResponse.json({error:"ID inválido"},{status:400});
 const supabase=await createClient();
 const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user)return NextResponse.json({error:"Inicia sesión"},
  {status:401,headers:{"Cache-Control":"no-store"}});

 const {data,error}=await supabase.from("demo_control_calidad_capturas")
  .select("id_captura,periodo,etiqueta,resultados")
  .eq("id_captura",id).maybeSingle();
 if(error||!data||!Array.isArray(data.resultados)||data.resultados.length!==10){
  return NextResponse.json({error:"Captura inexistente o no autorizada"},
   {status:404,headers:{"Cache-Control":"no-store"}});
 }
 const controles=data.resultados as Control[];
 const rows=controles.map(c=>[
  data.periodo,data.etiqueta,c.codigo,c.grupo,c.estado,c.valor,c.detalle,
  c.bloquea_emision?"SI":"NO",
  "CONTROL INTERNO DEMO - NO VALIDO PARA PAGO",
 ]);
 const contenido="\uFEFF"+[COLUMNAS,...rows]
  .map(f=>f.map((v,i)=>celda(v,i)).join(";")).join("\r\n")+"\r\n";
 return new NextResponse(contenido,{
  headers:{
   "Content-Type":"text/csv; charset=utf-8",
   "Content-Disposition":`attachment; filename="control-calidad-captura-${id}.csv"`,
   "Cache-Control":"private, no-store, max-age=0",
   "X-Content-Type-Options":"nosniff",
   "Referrer-Policy":"no-referrer",
  },
 });
}
