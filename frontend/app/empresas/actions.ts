"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "../../lib/supabase/server";
import { rucFormatoValido, documentoFormatoValido } from "../../lib/mype/identidad";
import { claveDeError, FECHA, UUID } from "../../lib/mensajes-sprint2";

// Sprint 2 · RF004 Gestión de empresas y RF005 Gestión de trabajadores.
// Las acciones validan el formato; las reglas y permisos definitivos están en las funciones de la base de datos.

const REGIMENES = ["MICRO", "PEQUENA", "GENERAL"];
const texto = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);

async function sesion() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) redirect("/login");
  return supabase;
}

function datosEmpresa(form: FormData) {
  const regimen = texto(form, "regimen", 10);
  const fecha = texto(form, "fecha_remype", 10);
  return {
    razon: texto(form, "razon_social"),
    regimen,
    fecha: regimen === "GENERAL" || !FECHA.test(fecha) ? null : fecha,
    valido: REGIMENES.includes(regimen),
  };
}

// HU013 · Registrar empresa con RUC y régimen
export async function registrarEmpresa(form: FormData): Promise<void> {
  const ruc = String(form.get("ruc") ?? "").trim();
  const d = datosEmpresa(form);
  if (!rucFormatoValido(ruc) || !d.valido) redirect("/empresas/nueva?error=ruc_invalido");
  const supabase = await sesion();
  const { error } = await supabase.rpc("registrar_empresa", {
    p_ruc: ruc, p_razon_social: d.razon, p_regimen: d.regimen, p_fecha_remype: d.fecha,
  });
  if (error) redirect(`/empresas/nueva?error=${claveDeError(error.message)}`);
  revalidatePath("/empresas");
  redirect("/empresas?estado=registrada");
}

// HU015 · Modificar empresa
export async function modificarEmpresa(form: FormData): Promise<void> {
  const id = texto(form, "empresa", 36);
  const d = datosEmpresa(form);
  if (!UUID.test(id)) redirect("/empresas?error=datos");
  if (!d.valido) redirect(`/empresas/${id}/editar?error=datos`);
  const supabase = await sesion();
  const { error } = await supabase.rpc("modificar_empresa", {
    p_id_empresa: id, p_razon_social: d.razon, p_regimen: d.regimen, p_fecha_remype: d.fecha,
  });
  if (error) redirect(`/empresas/${id}/editar?error=${claveDeError(error.message)}`);
  revalidatePath("/empresas");
  redirect("/empresas?estado=modificada");
}

// HU016 · Eliminar empresa sin trabajadores (confirmando con el RUC)
export async function eliminarEmpresa(form: FormData): Promise<void> {
  const id = texto(form, "empresa", 36);
  const ruc = texto(form, "ruc_confirmacion", 11);
  if (!UUID.test(id)) redirect("/empresas?error=datos");
  const supabase = await sesion();
  const { error } = await supabase.rpc("eliminar_empresa", { p_id_empresa: id, p_ruc_confirmacion: ruc });
  if (error) redirect(`/empresas/${id}/editar?error=${claveDeError(error.message)}`);
  revalidatePath("/empresas");
  redirect("/empresas?estado=eliminada");
}

// ---------------- Trabajadores ----------------
function condiciones(form: FormData) {
  const sistema = texto(form, "sistema_pension", 3);
  const sueldo = Number(texto(form, "sueldo", 12).replace(",", "."));
  return {
    cargo: texto(form, "cargo", 100),
    sueldo: Number.isFinite(sueldo) ? Math.round(sueldo * 100) / 100 : NaN,
    sistema,
    afp: sistema === "AFP" ? texto(form, "codigo_afp", 10) || null : null,
    comision: sistema === "AFP" ? texto(form, "tipo_comision", 5) || null : null,
  };
}

// HU017 · Registrar trabajador
export async function registrarTrabajador(form: FormData): Promise<void> {
  const empresa = texto(form, "empresa", 36);
  if (!UUID.test(empresa)) redirect("/empresas?error=datos");
  const base = `/empresas/${empresa}/trabajadores`;
  const tipo = texto(form, "tipo_documento", 3);
  const numeroDocumento = String(form.get("numero_documento") ?? "").trim().toUpperCase();
  if (!documentoFormatoValido(tipo,numeroDocumento)) redirect(`${base}?error=documento_formato#nuevo`);
  const fecha = texto(form, "fecha_ingreso", 10);
  const c = condiciones(form);
  if (!["DNI", "CE", "PAS"].includes(tipo) || !FECHA.test(fecha) || !Number.isFinite(c.sueldo) || !["ONP", "AFP"].includes(c.sistema)) {
    redirect(`${base}?error=datos#nuevo`);
  }
  const supabase = await sesion();
  const { error } = await supabase.rpc("registrar_trabajador", {
    p_id_empresa: empresa, p_tipo_documento: tipo, p_numero_documento: numeroDocumento,
    p_nombres: texto(form, "nombres", 100), p_apellidos: texto(form, "apellidos", 100), p_fecha_ingreso: fecha,
    p_tiene_hijos: form.get("tiene_hijos") === "on", p_cargo: c.cargo, p_sueldo: c.sueldo,
    p_sistema_pension: c.sistema, p_codigo_afp: c.afp, p_tipo_comision: c.comision,
  });
  if (error) redirect(`${base}?error=${claveDeError(error.message)}#nuevo`);
  revalidatePath(base);
  redirect(`${base}?estado=registrado`);
}

// HU019 · Modificar sueldo, cargo o sistema de pensión desde una fecha
export async function modificarCondiciones(form: FormData): Promise<void> {
  const empresa = texto(form, "empresa", 36);
  const trabajador = texto(form, "trabajador", 36);
  if (!UUID.test(empresa) || !UUID.test(trabajador)) redirect("/empresas?error=datos");
  const ficha = `/empresas/${empresa}/trabajadores/${trabajador}`;
  const desde = texto(form, "vigente_desde", 10);
  const c = condiciones(form);
  if (!FECHA.test(desde) || !Number.isFinite(c.sueldo) || !["ONP", "AFP"].includes(c.sistema)) redirect(`${ficha}?error=datos`);
  const supabase = await sesion();
  const { error } = await supabase.rpc("modificar_condiciones_trabajador", {
    p_id_trabajador: trabajador, p_vigente_desde: desde, p_cargo: c.cargo, p_sueldo: c.sueldo,
    p_sistema_pension: c.sistema, p_codigo_afp: c.afp, p_tipo_comision: c.comision,
  });
  if (error) redirect(`${ficha}?error=${claveDeError(error.message)}`);
  revalidatePath(ficha);
  redirect(`${ficha}?estado=modificado`);
}

// HU020 · Dar de baja
export async function darBajaTrabajador(form: FormData): Promise<void> {
  const empresa = texto(form, "empresa", 36);
  const trabajador = texto(form, "trabajador", 36);
  if (!UUID.test(empresa) || !UUID.test(trabajador)) redirect("/empresas?error=datos");
  const ficha = `/empresas/${empresa}/trabajadores/${trabajador}`;
  const fecha = texto(form, "fecha_cese", 10);
  if (!FECHA.test(fecha)) redirect(`${ficha}?error=fecha_cese`);
  const supabase = await sesion();
  const { error } = await supabase.rpc("dar_baja_trabajador", {
    p_id_trabajador: trabajador, p_fecha_cese: fecha, p_motivo: texto(form, "motivo", 20),
  });
  if (error) redirect(`${ficha}?error=${claveDeError(error.message)}`);
  revalidatePath(`/empresas/${empresa}/trabajadores`);
  redirect(`${ficha}?estado=baja`);
}
