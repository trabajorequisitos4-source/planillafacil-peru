"use server";

import { createHash, randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "../../../lib/supabase/server";

// En Preview, usa el hostname que Vercel asigna al despliegue.
// Nunca aceptes Host/X-Forwarded-Host del cliente para construir enlaces secretos.
const PREVIEW_HOST = process.env.VERCEL_ENV === "preview" ? process.env.VERCEL_URL : undefined;
const ORIGEN = PREVIEW_HOST && /^[a-z0-9-]+[.]vercel[.]app$/.test(PREVIEW_HOST)
  ? `https://${PREVIEW_HOST}`
  : "https://planillafacil-peru.vercel.app";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ROLES = ["REVISOR", "CONTADOR", "RRHH"] as const;

// HU003 · El dueño cambia el rol de un colaborador de su empresa.
export async function cambiarRolMiembroEmpresa(form: FormData): Promise<void> {
  const empresa = String(form.get("empresa") ?? "");
  const miembro = String(form.get("miembro") ?? "");
  const rol = String(form.get("rol") ?? "");
  if (!UUID.test(empresa) || !UUID.test(miembro) || !(ROLES as readonly string[]).includes(rol)) {
    redirect("/empresa/invitaciones?estado=rol_invalido");
  }
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");
  const { data, error } = await supabase.rpc("cambiar_rol_miembro_empresa", {
    p_id_empresa: empresa, p_id_usuario: miembro, p_rol: rol,
  });
  if (error || data !== true) redirect("/empresa/invitaciones?estado=error_rol");
  revalidatePath("/empresa/invitaciones");
  revalidatePath("/empresas");
  redirect("/empresa/invitaciones?estado=rol_cambiado");
}

export type ResultadoInvitacion ={ enlace?: string; correo?: string; vence?: string; error?: string };

function mensaje(errorCode?: string): string {
  if (errorCode === "23505") return "Ya existe una invitación pendiente o una membresía para ese correo.";
  if (errorCode === "54000") return "La empresa alcanzó el límite de invitaciones. Prueba otro día.";
  if (errorCode === "42501") return "Solo el dueño de la empresa puede crear esta invitación.";
  return "No se pudo crear la invitación. Revisa el correo y la empresa.";
}

export async function crearInvitacionEmpresa(form: FormData): Promise<ResultadoInvitacion> {
  const empresa = String(form.get("empresa") ?? "");
  const correo = String(form.get("correo") ?? "").trim().toLowerCase();
  const rol = String(form.get("rol") ?? "");
  if (!UUID.test(empresa) || correo.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo) ||
      !ROLES.some(r => r === rol)) {
    return { error: "Comprueba el correo, el rol y la empresa." };
  }
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { error: "Tu sesión terminó. Vuelve a iniciar sesión." };
  const codigo = randomBytes(32).toString("hex");
  const huella = createHash("sha256").update(codigo).digest("hex");
  const { data, error } = await supabase.rpc("crear_invitacion_empresa", {
    p_id_empresa: empresa, p_correo: correo, p_rol: rol, p_token_hash: huella,
  });
  if (error || !Array.isArray(data) || data.length !== 1) {
    return { error: mensaje(error?.code) };
  }
  revalidatePath("/empresa/invitaciones");
  return {
    enlace: `${ORIGEN}/invitacion/aceptar?codigo=${codigo}`,
    correo,
    vence: data[0].vence_en,
  };
}

export async function revocarInvitacionEmpresa(form: FormData): Promise<void> {
  const id = String(form.get("id_invitacion") ?? "");
  if (!UUID.test(id)) redirect("/empresa/invitaciones?estado=invalida");
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");
  const { data, error } = await supabase.rpc("revocar_invitacion_empresa", {
    p_id_invitacion: id,
  });
  if (error || data !== true) redirect("/empresa/invitaciones?estado=error");
  revalidatePath("/empresa/invitaciones");
  redirect("/empresa/invitaciones?estado=revocada");
}

export async function retirarMiembroEmpresa(form: FormData): Promise<void> {
  const empresa = String(form.get("empresa") ?? "");
  const miembro = String(form.get("miembro") ?? "");
  if (!UUID.test(empresa) || !UUID.test(miembro)) {
    redirect("/empresa/invitaciones?estado=miembro_invalido");
  }
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");
  const { data, error } = await supabase.rpc("retirar_miembro_empresa", {
    p_id_empresa: empresa, p_id_usuario: miembro,
  });
  if (error || data !== true) {
    redirect("/empresa/invitaciones?estado=error_miembro");
  }
  revalidatePath("/empresa/invitaciones");
  revalidatePath("/empresas");
  redirect("/empresa/invitaciones?estado=miembro_retirado");
}
