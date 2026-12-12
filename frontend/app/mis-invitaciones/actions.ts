"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "../../lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function aceptarDesdeBandeja(form: FormData): Promise<void> {
  const id = String(form.get("id_invitacion") ?? "");
  if (!UUID.test(id)) {
    redirect("/mis-invitaciones?estado=invalida");
  }
  const supabase = await createClient();
  const { data: { user }, error: errorUsuario } = await supabase.auth.getUser();
  if (errorUsuario || !user) redirect("/login");
  // La RPC vuelve a comprobar correo confirmado, destinatario, empresa y token de un solo uso.
  const { data, error } = await supabase.rpc("aceptar_mi_invitacion_empresa", {
    p_id_invitacion: id,
  });
  if (error || data !== true) {
    redirect("/mis-invitaciones?estado=error");
  }
  revalidatePath("/mis-invitaciones");
  revalidatePath("/dashboard");
  revalidatePath("/empresas");
  redirect("/empresas?invitacion=aceptada");
}

export async function rechazarDesdeBandeja(form: FormData): Promise<void> {
  const id = String(form.get("id_invitacion") ?? "");
  if (!UUID.test(id)) redirect("/mis-invitaciones?estado=invalida");
  const supabase = await createClient();
  const { data: { user }, error: errorUsuario } = await supabase.auth.getUser();
  if (errorUsuario || !user) redirect("/login");
  const { data, error } = await supabase.rpc("rechazar_mi_invitacion_empresa", {
    p_id_invitacion: id,
  });
  if (error || data !== true) redirect("/mis-invitaciones?estado=error");
  revalidatePath("/mis-invitaciones");
  revalidatePath("/dashboard");
  revalidatePath("/empresa/invitaciones");
  redirect("/mis-invitaciones?estado=rechazada");
}
