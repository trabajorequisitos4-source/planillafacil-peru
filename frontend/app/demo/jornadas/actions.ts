"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "../../../lib/supabase/server";

const RUTA = "/demo/jornadas";

export async function guardarHorario(formData: FormData) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");

  const id = String(formData.get("id_trabajador") ?? "");
  const dia = Number(formData.get("dia_semana"));
  const laborable = String(formData.get("laborable") ?? "");
  const vigencia = String(formData.get("vigente_desde") ?? "");
  const inicio = String(formData.get("inicio") ?? "");
  const fin = String(formData.get("fin") ?? "");
  const descanso = Number(formData.get("descanso_minutos") ?? "0");

  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const hora = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
  const fechaValida = /^\d{4}-(0[1-9]|1[0-2])-([0-2]\d|3[01])$/.test(vigencia)
    && !Number.isNaN(Date.parse(vigencia))
    && new Date(vigencia).toISOString().slice(0,10) === vigencia;
  if (!uuid.test(id) || !fechaValida || !Number.isInteger(dia) || dia<1 || dia>7
      || !["SI","NO"].includes(laborable)
      || !Number.isInteger(descanso) || descanso<0 || descanso>=1440
      || (laborable==="SI" && (!hora.test(inicio) || !hora.test(fin) || fin<=inicio))) {
    redirect(`${RUTA}?estado=invalido`);
  }

  const { data, error } = await supabase.rpc("programar_horario_demo", {
    p_id_trabajador: id,
    p_dia_semana: dia,
    p_vigente_desde: vigencia,
    p_laborable: laborable==="SI",
    p_inicio: laborable==="SI" ? `${inicio}:00` : null,
    p_fin: laborable==="SI" ? `${fin}:00` : null,
    p_descanso_minutos: laborable==="SI" ? descanso : 0,
  });

  if (error || !data) {
    console.error("Error configurando horario", error?.code ?? "SIN_CONFIRMACION");
    redirect(`${RUTA}?estado=error`);
  }

  revalidatePath(RUTA);
  redirect(`${RUTA}?periodo=${vigencia.slice(0,7)}&estado=guardado`);
}
