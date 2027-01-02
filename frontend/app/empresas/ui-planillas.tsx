import { redirect, notFound } from "next/navigation";
import { createClient } from "../../lib/supabase/server";
import { UUID } from "../../lib/mensajes-sprint2";
import { textoDeMensaje } from "../../lib/mensajes-sprint3";

const EXITO: Record<string, string> = {
  novedad_registrada: "Novedad registrada.",
  novedad_modificada: "Novedad actualizada. El cambio quedó en la auditoría.",
  novedad_eliminada_ok: "Novedad eliminada. Se conserva en la auditoría.",
  calculada: "Planilla calculada. Revísala antes de aprobarla.",
  recalculada: "Planilla recalculada.",
  planilla_eliminada: "Borrador eliminado. Las novedades se conservan.",
  aprobada: "Planilla aprobada. Ya no se puede modificar.",
  beneficios_calculados: "Beneficios calculados. Revísalos antes de pagar.",
  beneficio_modificado: "Beneficio actualizado. El cambio quedó en la auditoría.",
  beneficio_eliminado: "Beneficio eliminado. Se conserva en la auditoría.",
  beneficio_pagado: "Marcado como pagado. Ya no se puede modificar.",
  alerta_guardada: "Alerta guardada.",
  alerta_cumplida: "Obligación marcada como cumplida.",
  alerta_eliminada: "Alerta eliminada.",
  contacto: "Tus datos de contacto se guardaron.",
  boletas_emitidas: "Boletas emitidas.",
  boleta_rectificada: "Boleta rectificada. La anterior quedó anulada.",
  boleta_anulada: "Boleta anulada.",
  datos_pago: "Datos del trabajador guardados.",
  archivo_generado: "Archivo generado. Descárgalo abajo.",
  archivo_eliminado: "Archivo eliminado.",
  vacaciones_guardadas: "Vacaciones guardadas.",
  vacaciones_eliminadas: "Vacaciones eliminadas.",
  liquidado: "Liquidación calculada. Revísala con tu contador antes de pagar.",
};

export function AvisosPlanilla({ estado, error }: { estado?: string; error?: string }) {
  const ok = estado ? EXITO[estado] : null;
  const mal = textoDeMensaje(error);
  return (
    <>
      {ok && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">{ok}</p>}
      {mal && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{mal}</p>}
    </>
  );
}

// Sesión, empresa y rol del usuario. Devuelve 404 si la empresa no es suya.
export async function contextoEmpresa(id: string) {
  if (!UUID.test(id)) notFound();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const [{ data: empresa }, { data: rol }] = await Promise.all([
    supabase.from("empresas").select("razon_social,ruc,regimen_empresa").eq("id_empresa", id).maybeSingle(),
    supabase.rpc("mi_rol_en_empresa", { p_id_empresa: id }),
  ]);
  if (!empresa) notFound();
  return { supabase, empresa, rol: String(rol) };
}

export const SinAcceso = () => (
  <main className="mx-auto max-w-3xl px-4 py-10">
    <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Tu rol en esta empresa no permite ver novedades ni planillas.</p>
  </main>
);

export const PlanillaNoPublicada = () => (
  <main className="mx-auto max-w-3xl px-4 py-10">
    <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
      El módulo de planillas está habilitado solo en el entorno de pruebas hasta que un contador valide los cálculos.
    </p>
  </main>
);
