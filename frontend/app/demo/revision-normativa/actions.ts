"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "../../../lib/supabase/server";

const BASE="/demo/revision-normativa";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const AMBITOS=["ONP","AFP","ESSALUD","RENTA_QUINTA","CTS","GRATIFICACIONES"];
const DECISIONES=["EVIDENCIA_REVISADA","OBSERVADA","DESCARTADA"];

async function sesion(){
 const supabase=await createClient();
 const {data:{user},error}=await supabase.auth.getUser();
 if(error||!user)redirect("/login");
 return supabase;
}

export async function presentarEvidencia(form:FormData){
 const supabase=await sesion();
 const id=String(form.get("id_regla")??"");
 const ambito=String(form.get("ambito")??"");
 const url=String(form.get("url_evidencia")??"").trim();
 const resumen=String(form.get("resumen")??"").trim();
 if(!UUID.test(id)||!AMBITOS.includes(ambito)
   ||!/^https:\/\/[^\s]+$/i.test(url)||url.length>1000
   ||resumen.length<30||resumen.length>2000){
  redirect(`${BASE}?estado=evidencia_invalida`);
 }
 const {data,error}=await supabase.rpc("presentar_evidencia_normativa_demo",{
  p_id_regla:id,p_ambito:ambito,p_url:url,p_resumen:resumen,
 });
 if(error||!data){
  console.error("Error presentando evidencia",error?.code??"SIN_ID");
  redirect(`${BASE}?estado=evidencia_error`);
 }
 revalidatePath(BASE);
 redirect(`${BASE}?estado=evidencia_creada`);
}

export async function invitarValidador(form:FormData){
 const supabase=await sesion();
 const correo=String(form.get("correo")??"").trim();
 const operacion=String(form.get("operacion")??"");
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)||
  correo.length>254||!["INVITAR","REVOCAR"].includes(operacion)){
  redirect(`${BASE}?estado=invitacion_invalida`);
 }
 const {data,error}=await supabase.rpc("invitar_validador_normativo_demo",{
  p_correo:correo,p_activo:operacion==="INVITAR",
 });
 if(error||data!==true){
  console.error("Error designando revisor normativo",error?.code??"SIN_CONFIRMACION");
  redirect(`${BASE}?estado=invitacion_error`);
 }
 revalidatePath(BASE);
 redirect(`${BASE}?estado=${operacion==="INVITAR"?"invitado":"revocado"}`);
}

export async function responderInvitacion(form:FormData){
 const supabase=await sesion();
 const id=String(form.get("id_demo")??"");
 const respuesta=String(form.get("respuesta")??"");
 if(!UUID.test(id)||!["ACEPTAR","RECHAZAR"].includes(respuesta)){
  redirect(`${BASE}?estado=invitacion_invalida`);
 }
 const {data,error}=await supabase.rpc("responder_validador_normativo_demo",{
  p_id_demo:id,p_acepta:respuesta==="ACEPTAR",
 });
 if(error||data!==true){
  console.error("Error al responder invitación",error?.code??"SIN_CONFIRMACION");
  redirect(`${BASE}?estado=invitacion_error`);
 }
 revalidatePath(BASE);
 redirect(`${BASE}?estado=${respuesta==="ACEPTAR"?"aceptada":"rechazada"}`);
}

export async function revisarEvidencia(form:FormData){
 const supabase=await sesion();
 const id=String(form.get("id_expediente")??"");
 const decision=String(form.get("decision")??"");
 const comentario=String(form.get("comentario")??"").trim();
 if(!UUID.test(id)||!DECISIONES.includes(decision)||comentario.length>1000
  ||(decision!=="EVIDENCIA_REVISADA"&&comentario.length<10)){
  redirect(`${BASE}?estado=revision_invalida`);
 }
 const {data,error}=await supabase.rpc("revisar_evidencia_normativa_demo",{
  p_id_expediente:id,p_decision:decision,p_comentario:comentario,
 });
 if(error||data!==true){
  console.error("Error en revisión documental",error?.code??"SIN_CONFIRMACION");
  redirect(`${BASE}?estado=revision_error`);
 }
 revalidatePath(BASE);
 redirect(`${BASE}?estado=revisada`);
}
