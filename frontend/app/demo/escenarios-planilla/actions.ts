"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "../../../lib/supabase/server";

const RUTA="/demo/escenarios-planilla";

function mesValido(mes:string){
 return /^\d{4}-(0[1-9]|1[0-2])$/.test(mes);
}

export async function agregarAjuste(formData:FormData){
 const supabase=await createClient();
 const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user)redirect("/login");
 const trabajador=String(formData.get("trabajador")??"");
 const periodo=String(formData.get("periodo")??"");
 const codigo=String(formData.get("codigo")??"");
 const importeRaw=String(formData.get("importe")??"");
 const nota=String(formData.get("nota")??"").trim();
 const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
 const monto=/^\d{1,6}(?:\.\d{1,2})?$/;
 if(!uuid.test(trabajador)||!mesValido(periodo)
  ||!["EXTRA_DEMO","AJUSTE_MAS_DEMO","AJUSTE_MENOS_DEMO"].includes(codigo)
  ||!monto.test(importeRaw)||Number(importeRaw)<=0
  ||Number(importeRaw)>100000||nota.length>300){
  redirect(`${RUTA}?estado=invalido`);
 }
 const {error}=await supabase.rpc("crear_ajuste_simulacion_demo",{
  p_trabajador:trabajador,p_periodo:`${periodo}-01`,
  p_codigo:codigo,p_importe:Number(importeRaw),p_nota:nota,
 });
 if(error){
  console.error("Error al crear ajuste educativo",error.code);
  redirect(`${RUTA}?periodo=${periodo}&estado=error`);
 }
 revalidatePath(RUTA);
 redirect(`${RUTA}?periodo=${periodo}&estado=creado`);
}

export async function desactivarAjuste(formData:FormData){
 const supabase=await createClient();
 const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user)redirect("/login");
 const id=String(formData.get("id_ajuste")??"");
 const periodo=String(formData.get("periodo")??"");
 const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
 if(!uuid.test(id)||!mesValido(periodo))redirect(`${RUTA}?estado=invalido`);
 const {data,error}=await supabase.rpc("desactivar_ajuste_simulacion_demo",{p_id:id});
 if(error||data!==true){
  console.error("Error al desactivar ajuste educativo",error?.code??"SIN_CONFIRMACION");
  redirect(`${RUTA}?periodo=${periodo}&estado=error`);
 }
 revalidatePath(RUTA);
 redirect(`${RUTA}?periodo=${periodo}&estado=desactivado`);
}
