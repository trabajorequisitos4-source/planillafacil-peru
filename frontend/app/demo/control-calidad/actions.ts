"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "../../../lib/supabase/server";

const BASE="/demo/control-calidad";
export async function guardarControlCalidad(formData:FormData){
 const supabase=await createClient();
 const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user)redirect("/login");

 const periodo=String(formData.get("periodo")??"");
 const etiqueta=String(formData.get("etiqueta")??"").trim();
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(periodo)
 || etiqueta.length<3 || etiqueta.length>120){
  redirect(`${BASE}?estado=datos_invalidos`);
 }

 const {data,error}=await supabase.rpc("guardar_control_calidad_demo",{
  p_periodo:`${periodo}-01`,p_etiqueta:etiqueta,
 });
 if(error||!data){
  console.error("Error guardando controles",error?.code??"SIN_ID");
  redirect(`${BASE}?periodo=${periodo}&estado=error`);
 }
 revalidatePath(BASE);
 redirect(`/demo/historial-control-calidad?periodo=${periodo}&estado=guardado`);
}
