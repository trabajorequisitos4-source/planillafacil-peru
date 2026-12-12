
"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "../../../lib/supabase/server";
import { claveDemo, limpiarTexto, fechaIngresoValida, sueldoDemoValido } from "../../../lib/mype/registro-demo";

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
  const nombres = limpiarTexto(String(formData.get("nombres") ?? ""));
  const apellidos = limpiarTexto(String(formData.get("apellidos") ?? ""));
  const cargo = limpiarTexto(String(formData.get("cargo") ?? ""));
  const sueldoTexto = String(formData.get("sueldo") ?? "").trim();
  const fechaIngreso = String(formData.get("fecha_ingreso") ?? "").trim();

  const sueldo = Number(sueldoTexto);

  const textoValido = [nombres, apellidos, cargo].every(
    (valor) => valor.length >= 2 && valor.length <= 100
  );

  if (!textoValido || !sueldoDemoValido(sueldoTexto)) redirect(`${RUTA}?estado=datos_invalidos#registro`);
  if (!fechaIngresoValida(fechaIngreso)) redirect(`${RUTA}?estado=fecha_invalida#registro`);

  // Comprobar que el usuario tiene una prueba.
  const { data: demo, error: demoError } = await supabase
    .from("entornos_demo")
    .select("id_demo")
    .eq("id_usuario", user.id)
    .maybeSingle();

  if (demoError || !demo) {
    redirect(`${RUTA}?estado=sin_demo#registro`);
  }

  // Verificar vigencia en Supabase.
  const { data: permitido, error: permisoError } =
    await supabase.rpc("puede_usar_demo");

  if (permisoError || permitido !== true) {
    redirect(`${RUTA}?estado=demo_vencida#registro`);
  }

  // Detecta fichas repetidas ya existentes; la garantía concurrente requiere la protección SQL.
  const ficha={nombres,apellidos,cargo,sueldo,fecha_ingreso:fechaIngreso};
  const {data:similares,error:consultaError}=await supabase.from("demo_trabajadores")
    .select("nombres,apellidos,cargo,sueldo,fecha_ingreso").eq("id_demo",demo.id_demo)
    .eq("fecha_ingreso",fechaIngreso).eq("sueldo",sueldo).limit(1000);
  if(consultaError||(similares?.length??0)>=1000) redirect(`${RUTA}?estado=error_guardar#registro`);
  if(similares?.some(t=>claveDemo(t)===claveDemo(ficha))) redirect(`${RUTA}?estado=duplicado#registro`);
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
    if(insertError.code==="23505") redirect(`${RUTA}?estado=duplicado#registro`);
    if(insertError.code==="23514") redirect(`${RUTA}?estado=datos_invalidos#registro`);
    console.error("Error al registrar trabajador demo:", insertError.code);
    redirect(`${RUTA}?estado=error_guardar#registro`);
  }

  revalidatePath(RUTA);
  redirect(`${RUTA}?estado=guardado#registro`);
}
