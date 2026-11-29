
"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "../../../lib/supabase/server";

const RUTA = "/demo/trabajadores";

export async function guardarPension(formData: FormData) {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const idTrabajador = String(
    formData.get("id_trabajador") ?? ""
  );

  const sistema = String(
    formData.get("sistema_pension") ?? ""
  );

  const afp = String(formData.get("afp") ?? "");
  const tipoComision = String(
    formData.get("tipo_comision") ?? ""
  );

  const uuidValido =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  if (
    !uuidValido.test(idTrabajador) ||
    !["SIN_ASIGNAR", "ONP", "AFP"].includes(sistema)
  ) {
    redirect(`${RUTA}?estado=pension_invalida`);
  }

  if (
    sistema === "AFP" &&
    (
      !["HABITAT", "INTEGRA", "PRIMA", "PROFUTURO"].includes(afp) ||
      !["FLUJO", "SALDO"].includes(tipoComision)
    )
  ) {
    redirect(`${RUTA}?estado=pension_invalida`);
  }

  const { data, error } = await supabase.rpc(
    "configurar_pension_demo",
    {
      p_id_trabajador: idTrabajador,
      p_sistema: sistema,
      p_afp: sistema === "AFP" ? afp : null,
      p_tipo_comision:
        sistema === "AFP" ? tipoComision : null,
    }
  );

  if (error || data !== true) {
    console.error(
      "Error al configurar pensión:",
      error?.code ?? "SIN_CONFIRMACION"
    );

    redirect(`${RUTA}?estado=error_pension`);
  }

  revalidatePath(RUTA);
  redirect(`${RUTA}?estado=pension_guardada`);
}
