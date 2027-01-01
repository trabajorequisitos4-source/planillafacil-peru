import type { NextRequest } from "next/server";
import { UUID } from "../../../../../lib/mensajes-sprint2";
import { nombreMes } from "../../../../../lib/mensajes-sprint3";
import { pilotoHabilitado } from "../../../../../lib/mype/publicacion";
import { pdfReporte, xlsxReporte } from "../../../../../lib/reporte";
import { createClient } from "../../../../../lib/supabase/server";
import { costos } from "../datos";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const planilla = req.nextUrl.searchParams.get("planilla") ?? "";
  const formato = req.nextUrl.searchParams.get("formato") === "pdf" ? "pdf" : "xlsx";
  const noHay = () => new Response("No encontrado", { status: 404 });
  if (!pilotoHabilitado() || !UUID.test(id) || !UUID.test(planilla)) return noHay();
  const supabase = await createClient();
  const [{ data: p }, { data: e }] = await Promise.all([
    supabase.from("planillas").select("periodo,estado").eq("id_planilla", planilla).eq("id_empresa", id).maybeSingle(),
    supabase.from("empresas").select("razon_social,ruc").eq("id_empresa", id).maybeSingle(),
  ]);
  if (!p || !e) return noHay();
  const filas = await costos(supabase, planilla);
  const cuerpo = formato === "pdf"
    ? pdfReporte(`Planilla de ${nombreMes(p.periodo)}${p.estado === "BORRADOR" ? " (borrador)" : ""}`, `${e.razon_social} · RUC ${e.ruc}`, filas)
    : xlsxReporte(filas);
  return new Response(cuerpo, {
    headers: {
      "Content-Type": formato === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="planilla-${p.periodo.slice(0, 7)}.${formato}"`, "Cache-Control": "private, no-store",
    },
  });
}
