"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "../../lib/supabase/server";
import { UUID } from "../../lib/mensajes-sprint2";
import { MES, claveDeError } from "../../lib/mensajes-sprint3";

// Sprint 3 · RF007 Novedades del mes y RF008 Planillas.
// Las acciones validan el formato; las reglas y permisos definitivos están en las funciones de la base de datos.

const texto = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);
const numero = (f: FormData, k: string) => {
  const v = texto(f, k, 14);
  return /^\d{1,9}(\.\d{1,2})?$/.test(v) ? Number(v) : null;
};
const id = (f: FormData, k: string) => {
  const v = texto(f, k, 40);
  if (!UUID.test(v)) redirect("/empresas?error=datos");
  return v;
};

async function sesion() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) redirect("/login");
  return supabase;
}

function volver(ruta: string, error: { message: string } | null, estado: string): never {
  const union = ruta.includes("?") ? "&" : "?";
  if (error) redirect(`${ruta}${union}error=${claveDeError(error.message)}`);
  revalidatePath(ruta.split("?")[0]);
  redirect(`${ruta}${union}estado=${estado}`);
}

const rutaNovedades = (f: FormData) => {
  const mes = texto(f, "mes", 7);
  return `/empresas/${id(f, "empresa")}/novedades${MES.test(mes) ? `?mes=${mes}` : ""}`;
};

// HU025
export async function registrarNovedad(form: FormData): Promise<void> {
  const ruta = rutaNovedades(form);
  const mes = texto(form, "mes", 7);
  const supabase = await sesion();
  const { error } = await supabase.rpc("registrar_novedad", {
    p_id_trabajador: id(form, "trabajador"), p_periodo: MES.test(mes) ? `${mes}-01` : null,
    p_tipo: texto(form, "tipo", 20), p_cantidad: numero(form, "cantidad"), p_monto: numero(form, "monto"),
    p_observacion: texto(form, "observacion"),
  });
  volver(ruta, error, "novedad_registrada");
}

// HU027
export async function modificarNovedad(form: FormData): Promise<void> {
  const ruta = rutaNovedades(form);
  const supabase = await sesion();
  const { error } = await supabase.rpc("modificar_novedad", {
    p_id_novedad: id(form, "novedad"), p_cantidad: numero(form, "cantidad"), p_monto: numero(form, "monto"),
    p_observacion: texto(form, "observacion"),
  });
  volver(ruta, error, "novedad_modificada");
}

// HU028
export async function eliminarNovedad(form: FormData): Promise<void> {
  const ruta = rutaNovedades(form);
  const supabase = await sesion();
  const { error } = await supabase.rpc("eliminar_novedad", { p_id_novedad: id(form, "novedad") });
  volver(ruta, error, "novedad_eliminada_ok");
}

// HU029
export async function calcularPlanilla(form: FormData): Promise<void> {
  const empresa = id(form, "empresa");
  const mes = texto(form, "mes", 7);
  const supabase = await sesion();
  const { data, error } = await supabase.rpc("calcular_planilla", { p_id_empresa: empresa, p_periodo: MES.test(mes) ? `${mes}-01` : null });
  volver(error ? `/empresas/${empresa}/planillas` : `/empresas/${empresa}/planillas/${data}`, error, "calculada");
}

const rutaPlanilla = (f: FormData) => `/empresas/${id(f, "empresa")}/planillas/${id(f, "planilla")}`;

// HU031
export async function recalcularPlanilla(form: FormData): Promise<void> {
  const ruta = rutaPlanilla(form);
  const supabase = await sesion();
  const { error } = await supabase.rpc("recalcular_planilla", { p_id_planilla: id(form, "planilla") });
  volver(ruta, error, "recalculada");
}

// HU032
export async function eliminarPlanilla(form: FormData): Promise<void> {
  const ruta = rutaPlanilla(form);
  if (texto(form, "confirmar", 2) !== "si") redirect(`${ruta}?error=datos`);
  const supabase = await sesion();
  const { error } = await supabase.rpc("eliminar_planilla", { p_id_planilla: id(form, "planilla") });
  volver(error ? ruta : `/empresas/${id(form, "empresa")}/planillas`, error, "planilla_eliminada");
}

// HU033
export async function aprobarPlanilla(form: FormData): Promise<void> {
  const ruta = rutaPlanilla(form);
  if (texto(form, "confirmar", 2) !== "si") redirect(`${ruta}?error=datos`);
  const supabase = await sesion();
  const { error } = await supabase.rpc("aprobar_planilla", { p_id_planilla: id(form, "planilla") });
  volver(ruta, error, "aprobada");
}
