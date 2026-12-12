"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "../../../lib/supabase/server";

const RUTA = "/demo/revision-incidencias";

export async function revisarIncidencia(formData: FormData) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");

  const id = String(formData.get("id_incidencia") ?? "");
  const decision = String(formData.get("decision") ?? "");
  const comentario = String(formData.get("comentario") ?? "").trim();

  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (!uuid.test(id) || !["APROBADA","OBSERVADA","RECHAZADA"].includes(decision)
    || comentario.length > 500
    || (decision !== "APROBADA" && comentario.length === 0)) {
    redirect(`${RUTA}?estado=invalido`);
  }

  const { data, error } = await supabase.rpc("revisar_incidencia_demo",{
    p_id_incidencia:id,
    p_decision:decision,
    p_comentario:comentario,
  });
  if (error || data !== true) {
    console.error("Error de revisión", error?.code ?? "SIN_CONFIRMACION");
    redirect(`${RUTA}?estado=error`);
  }
  revalidatePath(RUTA);
  revalidatePath("/demo/asistencias");
  redirect(`${RUTA}?estado=revisado`);
}
