"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "../../../lib/supabase/server";

const RUTA = "/demo/revision-incidencias";

export async function designarRevisor(formData: FormData) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");

  const correo = String(formData.get("correo") ?? "").trim().toLowerCase();
  const activo = String(formData.get("accion") ?? "") === "AUTORIZAR";
  const accion = String(formData.get("accion") ?? "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)
    || correo.length > 254 || !["AUTORIZAR","REVOCAR"].includes(accion)) {
    redirect(`${RUTA}?estado=delegacion_invalida`);
  }

  const { data, error } = await supabase.rpc("designar_revisor_incidencias_demo", {
    p_correo: correo,
    p_activo: activo,
  });
  if (error || data !== true) {
    console.error("Error delegando revisión", error?.code ?? "SIN_CONFIRMACION");
    redirect(`${RUTA}?estado=delegacion_error`);
  }
  revalidatePath(RUTA);
  redirect(`${RUTA}?estado=${activo ? "delegado" : "revocado"}`);
}
