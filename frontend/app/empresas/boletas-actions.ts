"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { createClient } from "../../lib/supabase/server";
import { UUID } from "../../lib/mensajes-sprint2";
import { claveDeError, textoDeMensaje } from "../../lib/mensajes-sprint3";

// Sprint 5 · Boletas y archivos. Las reglas y los permisos están en la base de datos.
const texto = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);
const id = (f: FormData, k: string) => {
  const v = texto(f, k, 40);
  if (!UUID.test(v)) redirect("/empresas?error=datos");
  return v;
};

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

const boletas = (f: FormData) => `/empresas/${id(f, "empresa")}/boletas`;
const archivos = (f: FormData) => `/empresas/${id(f, "empresa")}/archivos`;

// HU050
export async function emitirBoletas(form: FormData): Promise<void> {
  const { error } = await llamar("emitir_boletas", { p_id_planilla: id(form, "planilla") });
  volver(boletas(form), error, "boletas_emitidas");
}

// HU052
export async function rectificarBoleta(form: FormData): Promise<void> {
  const { data, error } = await llamar("rectificar_boleta", { p_id: id(form, "boleta"), p_motivo: texto(form, "motivo") });
  volver(`${boletas(form)}/${error ? id(form, "boleta") : data}`, error, "boleta_rectificada");
}

// HU053
export async function anularBoleta(form: FormData): Promise<void> {
  const ficha = `${boletas(form)}/${id(form, "boleta")}`;
  if (texto(form, "confirmar", 2) !== "si") redirect(`${ficha}?error=datos`);
  const { error } = await llamar("anular_boleta", { p_id: id(form, "boleta"), p_motivo: texto(form, "motivo") });
  volver(ficha, error, "boleta_anulada");
}

export type Enlace = { url?: string; canal?: string; error?: string };

// HU054 · El enlace se muestra una sola vez y no viaja en la dirección de la página.
export async function compartirBoleta(_previo: Enlace, form: FormData): Promise<Enlace> {
  const canal = texto(form, "canal", 10);
  const { data, error } = await llamar("compartir_boleta", { p_id: id(form, "boleta"), p_canal: canal });
  if (error) return { error: textoDeMensaje(claveDeError(error.message)) ?? "No se pudo crear el enlace." };
  const h = await headers();
  const origen = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
  return { url: `${origen}/boleta/${data}`, canal };
}

export async function guardarDatosPago(form: FormData): Promise<void> {
  const { error } = await llamar("guardar_datos_pago", {
    p_id_trabajador: id(form, "trabajador"), p_banco: texto(form, "banco", 40), p_cuenta: texto(form, "cuenta", 30),
    p_cuspp: texto(form, "cuspp", 20), p_celular: texto(form, "celular", 15), p_correo: texto(form, "correo", 120),
  });
  volver(`${boletas(form)}/${id(form, "boleta")}`, error, "datos_pago");
}

// HU055 y HU056
export async function generarArchivo(form: FormData): Promise<void> {
  const { error } = await llamar("generar_exportacion", { p_id_planilla: id(form, "planilla"), p_tipo: texto(form, "tipo", 10) });
  volver(archivos(form), error, "archivo_generado");
}

// HU058
export async function eliminarArchivo(form: FormData): Promise<void> {
  const { error } = await llamar("eliminar_exportacion", { p_id: id(form, "archivo") });
  volver(archivos(form), error, "archivo_eliminado");
}

export type Apertura = { contenido?: unknown; hash?: string; error?: string };

// El trabajador abre su boleta sin cuenta.
export async function abrirBoleta(_previo: Apertura, form: FormData): Promise<Apertura> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("abrir_boleta", { p_token: texto(form, "token", 64), p_documento: texto(form, "documento", 12) });
  if (error || !data) return { error: "No se pudo abrir. Revisa tu número de documento o pide un enlace nuevo." };
  return data as Apertura;
}
