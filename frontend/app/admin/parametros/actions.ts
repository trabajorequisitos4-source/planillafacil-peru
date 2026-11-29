"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "../../../lib/supabase/server";

export async function aprobarTasa(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) redirect("/login");

  const id = String(formData.get("id_version") ?? "");
  const formatoUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  if (!formatoUuid.test(id)) {
    redirect("/admin/parametros?estado=id_invalido");
  }

  // La RPC comprueba nuevamente el rol global y la vigencia de la versión.
  const { data, error } = await supabase.rpc("aprobar_version_laboral", {
    p_id_version: id,
  });

  if (error || data !== true) {
    console.error("Error aprobando tasa:", error?.code ?? "SIN_CONFIRMACION");
    redirect("/admin/parametros?estado=error");
  }

  revalidatePath("/admin/parametros");
  revalidatePath("/demo/pensiones");
  redirect("/admin/parametros?estado=aprobada");
}
