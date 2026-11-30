import { NextRequest, NextResponse } from "next/server";
import { createClient } from "../../../../../lib/supabase/server";

const BUCKET="sustentos-incidencias-demo";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(
  request:NextRequest,
  {params}:{params:Promise<{id:string}>}
){
  const {id}=await params;
  if(!UUID.test(id)){
    return NextResponse.json({error:"Archivo inválido"},{status:400});
  }
  const supabase=await createClient();
  const {data:{user},error:authError}=await supabase.auth.getUser();
  if(authError||!user){
    return NextResponse.json({error:"Debes iniciar sesión"},{status:401});
  }

  // La tabla aplica RLS: propietario de demo o revisor que aceptó invitación.
  const {data:doc,error}=await supabase
    .from("demo_sustentos_incidencias")
    .select("ruta_storage")
    .eq("id_sustento",id)
    .maybeSingle();
  if(error||!doc){
    return NextResponse.json({error:"Documento no autorizado o inexistente"},{status:404});
  }
  const {data:enlace,error:signError}=await supabase.storage
    .from(BUCKET).createSignedUrl(doc.ruta_storage,60);
  if(signError||!enlace?.signedUrl){
    return NextResponse.json({error:"No se pudo abrir el documento"},{status:403});
  }
  // Registrar la emisión del enlace ANTES de entregarlo al navegador.
  // No demuestra una descarga efectiva; sí identifica quién lo solicitó.
  const {data:idAuditoria,error:auditError}=await supabase.rpc(
    "auditar_enlace_sustento_demo",{p_id_sustento:id}
  );
  if(auditError||!idAuditoria){
    return NextResponse.json(
      {error:"No se pudo registrar el acceso autorizado"},
      {status:503,headers:{"Cache-Control":"no-store"}}
    );
  }
  const response=NextResponse.redirect(enlace.signedUrl,302);
  response.headers.set("Cache-Control","private, no-store");
  response.headers.set("Referrer-Policy","no-referrer");
  return response;
}
