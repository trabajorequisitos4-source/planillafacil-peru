"use server";

import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "../../../lib/supabase/server";

export type ResultadoAceptacion = { error?: string };

export async function aceptarInvitacion(form: FormData): Promise<ResultadoAceptacion> {
  const codigo = String(form.get("codigo") ?? "");
  if (!/^[0-9a-f]{64}$/.test(codigo)) return { error: "El enlace no tiene un formato válido." };
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login?continuar=" + encodeURIComponent("/invitacion/aceptar?codigo=" + codigo));
  const huella = createHash("sha256").update(codigo).digest("hex");
  const { data, error } = await supabase.rpc("aceptar_invitacion_empresa", {
    p_token_hash: huella,
  });
  if (error || data !== true) {
    // No revelar cuál correo fue invitado ni si existe una cuenta.
    return { error: "No se pudo aceptar. Comprueba que utilizas exactamente el correo invitado, que esté verificado y que el enlace siga vigente." };
  }
  revalidatePath("/empresas");
  revalidatePath("/dashboard");
  redirect("/empresas?invitacion=aceptada");
}
