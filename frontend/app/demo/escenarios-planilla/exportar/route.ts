import { NextRequest, NextResponse } from "next/server";
import { createClient } from "../../../../lib/supabase/server";

type Fila={
 id_trabajador:string;
 nombres:string;
 apellidos:string;
 sistema_pension:string;
 sueldo_base:number|string;
 aporte_fondo:number|string;
 prima_seguro:number|string;
 comision_sueldo:number|string;
 descuento_pension:number|string;
 ingresos_referenciales:number|string;
 descuentos_referenciales:number|string;
 neto_pension_sin_ajustes:number|string;
 neto_escenario:number|string;
 cantidad_ajustes:number;
 requiere_revision:boolean;
};

const COLUMNAS=[
 "Periodo",
 "Trabajador",
 "Sistema pensionario",
 "Sueldo base",
 "Aporte fondo",
 "Prima seguro",
 "Comisión mensual",
 "Descuento pensionario total",
 "Ingresos hipotéticos",
 "Reducciones hipotéticas",
 "Neto pensionario sin ajustes",
 "Neto hipotético",
 "Ajustes",
 "Requiere revisión",
 "Tipo de documento",
];

// Excel CSV formula injection: neutralizar valores con prefijo de formula
// incluyendo espacios y controles iniciales.
function celda(v:string|number,indice:number){
 let valor=String(v);
 // Las columnas tipadas admiten importes negativos numéricos legítimos,
 // pero nunca fórmulas ni contenido arbitrario.
 const esMonto=indice>=3&&indice<=11;
 const esCantidad=indice===12;
 if((esMonto && /^-?\\d+(?:\\.\\d{1,2})?$/.test(valor)) ||
    (esCantidad && /^\\d+$/.test(valor))){
   return '"'+valor+'"';
 }
 if(/^[\\s\\u0000-\\u001f]*[=+@-]/u.test(valor) ||
    /^[\\u0000-\\u001f]/u.test(valor)){
   valor="'"+valor;
 }
 return '"'+valor.replaceAll('"','""')+'"';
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

 const {data,error}=await supabase.rpc("simular_escenario_conceptos_demo",{
  p_periodo:`${periodo}-01`,
 });
 if(error){
  return NextResponse.json({
   error:"No se pudo calcular. Comprueba tu demo y las tasas aprobadas."
  },{status:422,headers:{"Cache-Control":"no-store"}});
 }
 const filas=(data??[]) as Fila[];
 if(filas.length<1||filas.length>500){
  return NextResponse.json({error:"Cantidad de trabajadores fuera del rango"},
   {status:422,headers:{"Cache-Control":"no-store"}});
 }
 const valores=filas.map(r=>[
  periodo,`${r.nombres} ${r.apellidos}`,r.sistema_pension,
  r.sueldo_base,r.aporte_fondo,r.prima_seguro,r.comision_sueldo,
  r.descuento_pension,r.ingresos_referenciales,r.descuentos_referenciales,
  r.neto_pension_sin_ajustes,r.neto_escenario,r.cantidad_ajustes,
  r.requiere_revision?"SI":"NO",
  "SIMULACION NO VALIDA PARA PAGO",
 ]);
 const contenido="\uFEFF"+
  [COLUMNAS,...valores].map(f=>f.map((v,i)=>celda(v,i)).join(";")).join("\r\n")+"\r\n";
 return new NextResponse(contenido,{
  status:200,
  headers:{
   "Content-Type":"text/csv; charset=utf-8",
   "Content-Disposition":`attachment; filename="escenario-planillafacil-${periodo}.csv"`,
   "Cache-Control":"private, no-store, max-age=0",
   "X-Content-Type-Options":"nosniff",
   "Referrer-Policy":"no-referrer",
  }
 });
}
