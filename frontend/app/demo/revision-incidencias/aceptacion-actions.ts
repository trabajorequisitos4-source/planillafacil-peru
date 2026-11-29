"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "../../../lib/supabase/server";

const RUTA="/demo/revision-incidencias";

export async function responderInvitacion(formData:FormData){
  const supabase=await createClient();
  const {data:{user},error:authError}=await supabase.auth.getUser();
  if(authError||!user)redirect("/login");
  const id=String(formData.get("id_demo")??"");
  const decision=String(formData.get("respuesta")??"");
  const formato=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if(!formato.test(id)||!["ACEPTAR","RECHAZAR"].includes(decision)){
    redirect(`${RUTA}?estado=invitacion_invalida`);
  }
  const {data,error}=await supabase.rpc("responder_invitacion_revision_demo",{
    p_id_demo:id,p_acepta:decision==="ACEPTAR",
  });
  if(error||data!==true){
    console.error("No se pudo responder la invitación:",error?.code??"SIN_CONFIRMACION");
    redirect(`${RUTA}?estado=invitacion_error`);
  }
  revalidatePath(RUTA);
  redirect(`${RUTA}?estado=${decision==="ACEPTAR"?"invitacion_aceptada":"invitacion_rechazada"}`);
}
