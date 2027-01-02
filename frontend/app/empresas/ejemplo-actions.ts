"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "../../lib/supabase/server";

// Crea una empresa ficticia completa con las mismas funciones (y permisos) que el registro manual.
const EQUIPO = [
  ["70000001", "Luis", "Torres Rojas", "Ayudante de cocina", 1230, "ONP", null, false],
  ["70000002", "Rosa", "Quispe Huaman", "Maestra panadera", 2200, "ONP", null, true],
  ["70000003", "Carmen", "Flores Diaz", "Atención en tienda", 1450, "ONP", null, true],
] as const;

// RUC ficticio con dígito verificador válido.
function rucDeEjemplo() {
  const base = `20${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`;
  const suma = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2].reduce((t, peso, i) => t + peso * Number(base[i]), 0);
  const resto = 11 - (suma % 11);
  return base + (resto === 10 ? 0 : resto === 11 ? 1 : resto);
}

export async function crearEmpresaEjemplo(): Promise<string> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const propias = await supabase.from("empresa_usuarios").select("id_empresa").eq("id_usuario", user.id).limit(1);
  if (propias.error) return "No se pudo revisar tu cuenta. Inténtalo otra vez.";
  if (propias.data.length) { revalidatePath("/dashboard"); redirect("/dashboard"); }

  const empresa = await supabase.rpc("registrar_empresa", {
    p_ruc: rucDeEjemplo(), p_razon_social: "Panaderia de ejemplo", p_regimen: "GENERAL", p_fecha_remype: null,
  });
  if (empresa.error || !empresa.data) return `No se pudo crear la empresa: ${empresa.error?.message ?? "sin respuesta"}`;

  const ingreso = `${new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Lima" }).format(new Date()).slice(0, 7)}-01`;
  for (const [i, [documento, nombres, apellidos, cargo, sueldo, sistema, afp, hijos]] of EQUIPO.entries()) {
    const alta = await supabase.rpc("registrar_trabajador", {
      p_id_empresa: empresa.data, p_tipo_documento: "DNI", p_numero_documento: documento,
      p_nombres: nombres, p_apellidos: apellidos, p_fecha_ingreso: ingreso, p_tiene_hijos: hijos,
      p_cargo: cargo, p_sueldo: sueldo, p_sistema_pension: sistema, p_codigo_afp: afp, p_tipo_comision: afp ? "FLUJO" : null,
    });
    if (alta.error) return `La empresa se creó, pero faltó un trabajador: ${alta.error.message}`;
    // El primer trabajador lleva tu correo para que puedas ver "Mi portal".
    if (i === 0 && user.email) {
      const contacto = await supabase.rpc("guardar_datos_pago", {
        p_id_trabajador: alta.data, p_banco: "", p_cuenta: "", p_cuspp: "", p_celular: "", p_correo: user.email,
      });
      if (contacto.error) return `La empresa se creó, pero no se pudo unir tu portal: ${contacto.error.message}`;
    }
  }
  revalidatePath("/dashboard");
  redirect("/dashboard");
}
