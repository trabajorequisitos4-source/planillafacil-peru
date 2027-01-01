"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "../../lib/supabase/server";
import { FECHA, UUID } from "../../lib/mensajes-sprint2";
import { claveDeError } from "../../lib/mensajes-sprint3";

// Sprint 6 · Alertas y portal. Las reglas y los permisos están en la base de datos.
const texto = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);
const uuid = (f: FormData, k: string) => (UUID.test(texto(f, k, 40)) ? texto(f, k, 40) : null);

async function llamar(funcion: string, args: Record<string, unknown>) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return supabase.rpc(funcion, args);
}

function volver(ruta: string, error: { message: string } | null, estado: string): never {
  if (error) redirect(`${ruta}?error=${claveDeError(error.message)}`);
  revalidatePath(ruta);
  redirect(`${ruta}?estado=${estado}`);
}

const alertas = (f: FormData) => {
  const empresa = uuid(f, "empresa");
  if (!empresa) redirect("/empresas?error=datos");
  return `/empresas/${empresa}/alertas`;
};

// HU059 y HU061
export async function guardarAlerta(form: FormData): Promise<void> {
  const dias = texto(form, "dias", 2);
  const { error } = await llamar("guardar_alerta", {
    p_id: uuid(form, "alerta"), p_id_empresa: uuid(form, "empresa"), p_tipo: texto(form, "tipo", 13) || null,
    p_descripcion: texto(form, "descripcion", 120), p_fecha: FECHA.test(texto(form, "fecha")) ? texto(form, "fecha") : null,
    p_canal: texto(form, "canal", 10), p_dias: /^\d{1,2}$/.test(dias) ? Number(dias) : null,
  });
  volver(alertas(form), error, "alerta_guardada");
}

// HU062 y marcar como cumplida
export async function cerrarAlerta(form: FormData): Promise<void> {
  const estado = texto(form, "nuevo", 10);
  const { error } = await llamar("cerrar_alerta", { p_id: uuid(form, "alerta"), p_estado: estado });
  volver(alertas(form), error, estado === "CUMPLIDA" ? "alerta_cumplida" : "alerta_eliminada");
}

// HU068
export async function actualizarContacto(form: FormData): Promise<void> {
  const { error } = await llamar("actualizar_mi_contacto", {
    p_id_trabajador: uuid(form, "trabajador"), p_celular: texto(form, "celular", 15), p_direccion: texto(form, "direccion", 150),
  });
  volver("/mi-portal", error, "contacto");
}
