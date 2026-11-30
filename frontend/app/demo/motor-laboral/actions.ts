"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "../../../lib/supabase/server";

const URL="/demo/motor-laboral";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export async function configurarPerfilLaboral(form:FormData){
 const supabase=await createClient();
 const {data:{user},error}=await supabase.auth.getUser();
 if(error||!user)redirect("/login");
 const id=String(form.get("trabajador")??"");
 const regimen=String(form.get("regimen")??"");
 const jornada=String(form.get("jornada")??"");
 const familia=form.get("familia")==="SI";
 const remype=form.get("remype")==="SI";
 const observaciones=String(form.get("observaciones")??"").trim();
 if(!UUID.test(id)||!["GENERAL_728","MICRO_REMYPE","PEQUENA_REMYPE","PENDIENTE"].includes(regimen)
 || !/^\d{1,2}(?:\.\d{1,2})?$/.test(jornada)
 || Number(jornada)<=0||Number(jornada)>12||observaciones.length>500){
  redirect(`${URL}?estado=datos_invalidos`);
 }
 const {data,error:rpcError}=await supabase.rpc("configurar_perfil_laboral_demo",{
  p_id_trabajador:id,p_regimen:regimen,p_jornada_horas:Number(jornada),
  p_asignacion_acreditada:familia,p_remype_verificado:remype,
  p_observaciones:observaciones,
 });
 if(rpcError||data!==true){
  console.error("No se pudo configurar perfil de simulación",rpcError?.code??"SIN_CONFIRMACION");
  redirect(`${URL}?estado=error_perfil`);
 }
 revalidatePath(URL);
 redirect(`${URL}?estado=perfil_guardado`);
}
