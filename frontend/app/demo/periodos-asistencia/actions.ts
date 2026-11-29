"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "../../../lib/supabase/server";

const RUTA = "/demo/periodos-asistencia";

export async function cambiarEstadoPeriodo(formData:FormData) {
  const supabase = await createClient();
  const {data:{user},error:authError}=await supabase.auth.getUser();
  if(authError||!user)redirect("/login");
  const periodo=String(formData.get("periodo")??"");
  const estado=String(formData.get("estado")??"");
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(periodo)
    || !["BORRADOR","EN_REVISION","CERRADO"].includes(estado)){
    redirect(`${RUTA}?estado=invalido`);
  }
  const {data,error}=await supabase.rpc("cambiar_estado_asistencia_demo",{
    p_periodo:`${periodo}-01`,
    p_estado:estado,
  });
  if(error || data!==estado){
    console.error("No se pudo cambiar control mensual",error?.code??"SIN_CONFIRMACION");
    redirect(`${RUTA}?periodo=${periodo}&estado=error`);
  }
  revalidatePath(RUTA);
  redirect(`${RUTA}?periodo=${periodo}&estado=guardado`);
}
