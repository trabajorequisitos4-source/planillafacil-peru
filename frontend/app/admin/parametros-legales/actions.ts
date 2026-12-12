"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "../../../lib/supabase/server";
import { claveDeError, FECHA } from "../../../lib/mensajes-sprint2";

// Sprint 2 · RF006 Gestión de parámetros legales (HU021, HU023 y HU024).
// Solo el administrador normativo; la base de datos lo vuelve a comprobar en cada función.
const RUTA = "/admin/parametros-legales";
const texto = (f: FormData, k: string, max = 300) => String(f.get(k) ?? "").trim().slice(0, max);
const numero = (f: FormData, k: string) => Number(texto(f, k, 20).replace(",", "."));

async function sesion() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) redirect("/login");
  return supabase;
}

export async function registrarParametro(form: FormData): Promise<void> {
  const desde = texto(form, "vigente_desde", 10), hasta = texto(form, "vigente_hasta", 10), valor = numero(form, "valor");
  if (!FECHA.test(desde) || !FECHA.test(hasta) || !Number.isFinite(valor)) redirect(`${RUTA}?error=datos#nuevo`);
  const supabase = await sesion();
  const { error } = await supabase.rpc("registrar_parametro_legal", {
    p_codigo: texto(form, "codigo", 40).toUpperCase(), p_vigente_desde: desde, p_vigente_hasta: hasta, p_valor: valor,
    p_unidad: texto(form, "unidad", 10), p_fuente_url: texto(form, "fuente_url", 500), p_descripcion: texto(form, "descripcion"),
  });
  if (error) redirect(`${RUTA}?error=${claveDeError(error.message)}#nuevo`);
  revalidatePath(RUTA);
  redirect(`${RUTA}?estado=parametro_registrado`);
}

export async function modificarParametro(form: FormData): Promise<void> {
  const desde = texto(form, "vigente_desde", 10), hasta = texto(form, "vigente_hasta", 10), valor = numero(form, "valor");
  if (!FECHA.test(desde) || !FECHA.test(hasta) || !Number.isFinite(valor)) redirect(`${RUTA}?error=datos`);
  const supabase = await sesion();
  const { error } = await supabase.rpc("modificar_parametro_legal", {
    p_codigo: texto(form, "codigo", 40), p_vigente_desde: desde, p_valor: valor, p_vigente_hasta: hasta,
    p_fuente_url: texto(form, "fuente_url", 500), p_descripcion: texto(form, "descripcion"),
  });
  if (error) redirect(`${RUTA}?error=${claveDeError(error.message)}`);
  revalidatePath(RUTA);
  redirect(`${RUTA}?estado=parametro_modificado`);
}

export async function eliminarParametro(form: FormData): Promise<void> {
  const desde = texto(form, "vigente_desde", 10);
  if (!FECHA.test(desde)) redirect(`${RUTA}?error=datos`);
  const supabase = await sesion();
  const { error } = await supabase.rpc("eliminar_parametro_legal", {
    p_codigo: texto(form, "codigo", 40), p_vigente_desde: desde, p_motivo: texto(form, "motivo"),
  });
  if (error) redirect(`${RUTA}?error=${claveDeError(error.message)}`);
  revalidatePath(RUTA);
  redirect(`${RUTA}?estado=parametro_eliminado`);
}
