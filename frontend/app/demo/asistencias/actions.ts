"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "../../../lib/supabase/server";

const ruta = "/demo/asistencias";

export async function registrarIncidencia(formData: FormData) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");

  const id = String(formData.get("id_trabajador") ?? "");
  const fecha = String(formData.get("fecha") ?? "");
  const tipo = String(formData.get("tipo") ?? "");
  const observacion = String(formData.get("observacion") ?? "").trim();
  const minutosRaw = String(formData.get("minutos_tardanza") ?? "").trim();

  const tipos = new Set(["ASISTENCIA", "INASISTENCIA", "TARDANZA",
    "PERMISO", "DESCANSO_MEDICO", "VACACIONES"]);
  const fechaValida = /^\d{4}-(0[1-9]|1[0-2])-([0-2]\d|3[01])$/.test(fecha)
    && !Number.isNaN(new Date(`${fecha}T00:00:00Z`).getTime())
    && new Date(`${fecha}T00:00:00Z`).toISOString().slice(0, 10) === fecha;
  const idValido = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);

  if (!idValido || !fechaValida || !tipos.has(tipo) || observacion.length > 500) {
    redirect(`${ruta}?estado=datos_invalidos`);
  }
  let minutos: number | null = null;
  if (tipo === "TARDANZA") {
    if (!/^\d+$/.test(minutosRaw) || Number(minutosRaw) < 1 || Number(minutosRaw) > 1440) {
      redirect(`${ruta}?estado=minutos_invalidos`);
    }
    minutos = Number(minutosRaw);
  }

  const { error } = await supabase.rpc("registrar_incidencia_asistencia_demo", {
    p_id_trabajador: id,
    p_fecha: fecha,
    p_tipo: tipo,
    p_minutos_tardanza: minutos,
    p_observacion: observacion,
  });
  if (error) {
    console.error("No se pudo registrar incidencia demo:", error.code);
    redirect(`${ruta}?estado=error`);
  }

  revalidatePath(ruta);
  redirect(`${ruta}?periodo=${fecha.slice(0, 7)}&estado=guardado`);
}
