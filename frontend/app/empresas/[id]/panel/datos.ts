import type { createClient } from "../../../../lib/supabase/server";
import type { FilaCosto } from "../../../../lib/reporte";

// RLS decide quién puede leer las planillas.
export async function costos(supabase: Awaited<ReturnType<typeof createClient>>, planilla: string): Promise<FilaCosto[]> {
  const { data, error } = await supabase.from("detalle_planilla")
    .select("total_ingresos,total_descuentos,neto_a_pagar,aporte_empleador,trabajadores(nombres,apellidos)").eq("id_planilla", planilla);
  if (error) throw new Error("No se pudo consultar el costo.");
  return ((data ?? []) as unknown as { total_ingresos: number; total_descuentos: number; neto_a_pagar: number; aporte_empleador: number; trabajadores: { nombres: string; apellidos: string } }[])
    .map(d => ({ trabajador: `${d.trabajadores.apellidos}, ${d.trabajadores.nombres}`, ingresos: Number(d.total_ingresos), descuentos: Number(d.total_descuentos), neto: Number(d.neto_a_pagar), aportes: Number(d.aporte_empleador) }))
    .sort((a, b) => a.trabajador.localeCompare(b.trabajador));
}
