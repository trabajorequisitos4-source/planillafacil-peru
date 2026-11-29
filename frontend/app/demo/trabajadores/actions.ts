
"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "../../../lib/supabase/server";

const RUTA = "/demo/trabajadores";

export async function registrarTrabajador(formData: FormData) {
  const supabase = await createClient();

  // Comprobar identidad en el servidor.
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  // Validar los datos recibidos.
  const nombres = String(formData.get("nombres") ?? "").trim();
  const apellidos = String(formData.get("apellidos") ?? "").trim();
  const cargo = String(formData.get("cargo") ?? "").trim();
  const sueldoTexto = String(formData.get("sueldo") ?? "").trim();
  const fechaIngreso = String(formData.get("fecha_ingreso") ?? "").trim();

  const sueldo = Number(sueldoTexto);

  const textoValido = [nombres, apellidos, cargo].every(
    (valor) => valor.length >= 2 && valor.length <= 100
  );

  const sueldoValido =
    /^\d+(\.\d{1,2})?$/.test(sueldoTexto) &&
    Number.isFinite(sueldo) &&
    sueldo >= 0 &&
    sueldo <= 1000000;

  const fechaValida =
    /^\d{4}-\d{2}-\d{2}$/.test(fechaIngreso) &&
    !Number.isNaN(Date.parse(fechaIngreso)) &&
    new Date(fechaIngreso).toISOString().slice(0, 10) ===
      fechaIngreso;

  if (!textoValido || !sueldoValido || !fechaValida) {
    redirect(`${RUTA}?estado=datos_invalidos`);
  }

  // Comprobar que el usuario tiene una prueba.
  const { data: demo, error: demoError } = await supabase
    .from("entornos_demo")
    .select("id_demo")
    .eq("id_usuario", user.id)
    .maybeSingle();

  if (demoError || !demo) {
    redirect(`${RUTA}?estado=sin_demo`);
  }

  // Verificar vigencia en Supabase.
  const { data: permitido, error: permisoError } =
    await supabase.rpc("puede_usar_demo");

  if (permisoError || permitido !== true) {
    redirect(`${RUTA}?estado=demo_vencida`);
  }

  // RLS verifica nuevamente usuario y vigencia.
  const { error: insertError } = await supabase
    .from("demo_trabajadores")
    .insert({
      id_demo: demo.id_demo,
      nombres,
      apellidos,
      cargo,
      sueldo,
      fecha_ingreso: fechaIngreso,
    });

  if (insertError) {
    console.error("Error al registrar trabajador demo:", insertError.code);
    redirect(`${RUTA}?estado=error_guardar`);
  }

  revalidatePath(RUTA);
  redirect(`${RUTA}?estado=guardado`);
}
