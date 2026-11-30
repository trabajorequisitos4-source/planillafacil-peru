
"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "../../../lib/supabase/server";

const RUTA = "/demo/planillas";

export async function generarPlanilla(formData: FormData) {
  const supabase = await createClient();

  // Verificar la cuenta desde el servidor.
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  if (formData.get("confirmacion") !== "SI") {
    redirect(`${RUTA}?estado=confirmar_simulacion`);
  }

  // El formulario entrega YYYY-MM.
  const periodo = String(formData.get("periodo") ?? "");

  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(periodo)) {
    redirect(`${RUTA}?estado=periodo_invalido`);
  }

  // Convertir a primer día del mes.
  const fechaPeriodo = `${periodo}-01`;

  // Supabase valida la vigencia y la propiedad
  // de los registros dentro de la función SQL.
  const { data, error } = await supabase.rpc(
    "generar_planilla_demo",
    {
      p_periodo: fechaPeriodo,
    }
  );

  if (error) {
    console.error(
      "No se pudo generar la simulación:",
      error.code
    );

    redirect(`${RUTA}?estado=error_generar`);
  }

  const resultado = Array.isArray(data) ? data[0] : null;

  if (!resultado?.id_planilla) {
    redirect(`${RUTA}?estado=error_generar`);
  }

  revalidatePath(RUTA);

  redirect(`${RUTA}?estado=generada`);
}

/**
 * Nueva ruta de cálculo: el motor crea la planilla, sus detalles y
 * los snapshots inmutables en una única transacción PostgreSQL.
 * La RPC rechaza meses ya generados.
 */
export async function generarPlanillaPensionada(formData: FormData) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");

  if (formData.get("confirmacion") !== "SI") {
    redirect(`${RUTA}?estado=confirmar_simulacion`);
  }
  const periodo = String(formData.get("periodo") ?? "");
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(periodo)) {
    redirect(`${RUTA}?estado=periodo_invalido`);
  }

  const { data, error } = await supabase.rpc(
    "generar_planilla_demo_con_pension",
    { p_periodo: `${periodo}-01` },
  );

  const resultado = Array.isArray(data) ? data[0] : null;
  if (error || !resultado?.id_planilla) {
    console.error("No se pudo generar la planilla pensionada", error?.code ?? "SIN_RESULTADO");
    redirect(`${RUTA}?estado=error_pensionada`);
  }

  revalidatePath(RUTA);
  redirect(`${RUTA}?estado=pensionada_generada`);
}
