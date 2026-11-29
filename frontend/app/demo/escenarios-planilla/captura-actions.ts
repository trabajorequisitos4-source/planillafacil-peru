"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "../../../lib/supabase/server";

const RUTA="/demo/escenarios-planilla";

export async function guardarCaptura(formData:FormData) {
  const supabase=await createClient();
  const {data:{user},error:authError}=await supabase.auth.getUser();
  if(authError||!user)redirect("/login");

  const periodo=String(formData.get("periodo")??"");
  const etiqueta=String(formData.get("etiqueta")??"").trim();
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(periodo)
     || etiqueta.length===0 || etiqueta.length>100) {
    redirect(`${RUTA}?estado=captura_invalida`);
  }

  const {data,error}=await supabase.rpc("guardar_captura_escenario_demo",{
    p_periodo:`${periodo}-01`,p_etiqueta:etiqueta,
  });
  if(error||!data) {
    console.error("No se pudo guardar captura de escenario:",error?.code??"SIN_ID");
    redirect(`${RUTA}?periodo=${periodo}&estado=captura_error`);
  }
  revalidatePath(RUTA);
  redirect(`/demo/historial-escenarios?periodo=${periodo}&estado=captura_guardada`);
}
