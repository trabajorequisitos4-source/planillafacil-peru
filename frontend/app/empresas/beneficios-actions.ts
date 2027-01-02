"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "../../lib/supabase/server";
import { FECHA, UUID } from "../../lib/mensajes-sprint2";
import { claveDeError } from "../../lib/mensajes-sprint3";

// Sprint 4 · Beneficios sociales. Aquí se valida el formato; las reglas y permisos están en la base de datos.
const texto = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);
const entero = (f: FormData, k: string) => (/^\d{1,4}$/.test(texto(f, k)) ? Number(texto(f, k)) : null);
const fecha = (f: FormData, k: string) => (FECHA.test(texto(f, k)) ? texto(f, k) : null);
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

const lista = (f: FormData) => `/empresas/${id(f, "empresa")}/beneficios`;
const ficha = (f: FormData) => `${lista(f)}/${id(f, "beneficio")}`;

// HU034 y HU038 · El periodo llega como "anio-semestre".
export async function calcularBeneficios(form: FormData): Promise<void> {
  const [anio, semestre] = texto(form, "periodo", 6).split("-").map(Number);
  const { error } = await llamar("calcular_beneficios", {
    p_id_empresa: id(form, "empresa"), p_tipo: texto(form, "tipo", 13), p_anio: anio || null, p_semestre: semestre || null,
  });
  volver(lista(form), error, "beneficios_calculados");
}

// HU046
export async function calcularLiquidacion(form: FormData): Promise<void> {
  const { data, error } = await llamar("calcular_liquidacion", { p_id_trabajador: id(form, "trabajador") });
  volver(error ? lista(form) : `${lista(form)}/${data}`, error, "liquidado");
}

// HU036, HU040, HU048
export async function modificarBeneficio(form: FormData): Promise<void> {
  const { error } = await llamar("modificar_beneficio", {
    p_id: id(form, "beneficio"), p_dias: entero(form, "dias"),
    p_banco: form.has("banco") ? texto(form, "banco", 40) : null, p_observacion: texto(form, "observacion"),
  });
  volver(ficha(form), error, "beneficio_modificado");
}

// HU037, HU041, HU049
export async function eliminarBeneficio(form: FormData): Promise<void> {
  if (texto(form, "confirmar", 2) !== "si") redirect(`${ficha(form)}?error=datos`);
  const { error } = await llamar("eliminar_beneficio", { p_id: id(form, "beneficio") });
  volver(error ? ficha(form) : lista(form), error, "beneficio_eliminado");
}

export async function pagarBeneficio(form: FormData): Promise<void> {
  const { error } = await llamar("pagar_beneficio", { p_id: id(form, "beneficio"), p_fecha: fecha(form, "fecha") });
  volver(ficha(form), error, "beneficio_pagado");
}

// HU042 y HU044
export async function guardarVacaciones(form: FormData): Promise<void> {
  const ruta = `/empresas/${id(form, "empresa")}/vacaciones`;
  const existente = texto(form, "vacacion", 40);
  const { error } = await llamar("guardar_vacaciones", {
    p_id: UUID.test(existente) ? existente : null,
    p_id_trabajador: UUID.test(texto(form, "trabajador", 40)) ? texto(form, "trabajador", 40) : null,
    p_inicio: fecha(form, "inicio"), p_dias: entero(form, "dias"), p_adelanto: texto(form, "adelanto") === "si",
  });
  volver(ruta, error, "vacaciones_guardadas");
}

// HU045
export async function eliminarVacaciones(form: FormData): Promise<void> {
  const ruta = `/empresas/${id(form, "empresa")}/vacaciones`;
  const { error } = await llamar("eliminar_vacaciones", { p_id: id(form, "vacacion") });
  volver(ruta, error, "vacaciones_eliminadas");
}
