import { NextRequest, NextResponse } from "next/server";
import { createClient } from "../../../../../lib/supabase/server";

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const COLUMNAS=[
 "Periodo","Referencia captura","Trabajador","Sistema pensionario",
 "Sueldo base","Pensión ONP/AFP","Ingreso hipotético",
 "Reducción hipotética","Neto referencial","Advertencia",
];

function celda(valor:string,indice:number){
 // Columnas de importes numéricas tipadas (la base persiste decimal).
 if(indice>=4&&indice<=8 && /^-?\d+(?:\.\d{1,2})?$/.test(valor)){
  return '"'+valor+'"';
 }
 let seguro=valor;
 if(/^[\s\u0000-\u001f]*[=+@-]/u.test(seguro) ||
    /^[\u0000-\u001f]/u.test(seguro)){
  seguro="'"+seguro;
 }
 return '"'+seguro.replaceAll('"','""')+'"';
}
function valor(v:unknown){return v==null?"":String(v);}

export async function GET(
 _request:NextRequest,
 {params}:{params:Promise<{id:string}>}
){
 const {id}=await params;
 if(!UUID.test(id)){
  return NextResponse.json({error:"Identificador inválido"},{status:400});
 }
 const supabase=await createClient();
 const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user){
  return NextResponse.json({error:"No autenticado"},{status:401,
   headers:{"Cache-Control":"no-store"}});
 }

 const {data,error}=await supabase.from("demo_escenarios_capturas")
  .select("id_captura,periodo,etiqueta,detalles")
  .eq("id_captura",id).maybeSingle();
 if(error||!data){
  return NextResponse.json({error:"Captura no encontrada o no autorizada"},
   {status:404,headers:{"Cache-Control":"no-store"}});
 }
 const detalles=data.detalles;
 if(!Array.isArray(detalles)||detalles.length<1||detalles.length>500){
  return NextResponse.json({error:"Detalles inválidos en captura"},
   {status:422,headers:{"Cache-Control":"no-store"}});
 }

 const filas=detalles.map((x:unknown)=>{
  const d=(x&&typeof x==="object"&&!Array.isArray(x))?
    x as Record<string,unknown>:{};
  return [
   valor(data.periodo),valor(data.etiqueta),
   `${valor(d.nombres)} ${valor(d.apellidos)}`.trim(),
   valor(d.sistema_pension),valor(d.sueldo_base),
   valor(d.descuento_pension),valor(d.ingresos_referenciales),
   valor(d.descuentos_referenciales),valor(d.neto_escenario),
   "ESCENARIO EDUCATIVO - NO APTO PARA PAGO",
  ];
 });
 const contenido="\uFEFF"+
  [COLUMNAS,...filas].map(f=>f.map((v,i)=>celda(v,i)).join(";")).join("\r\n")+"\r\n";
 return new NextResponse(contenido,{
  headers:{
   "Content-Type":"text/csv; charset=utf-8",
   "Content-Disposition":`attachment; filename="captura-escenario-${id}.csv"`,
   "Cache-Control":"private, no-store, max-age=0",
   "X-Content-Type-Options":"nosniff",
   "Referrer-Policy":"no-referrer",
  }
 });
}
