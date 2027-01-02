import { pdfBoleta } from "../../../../../../lib/boleta-pdf";
import { UUID } from "../../../../../../lib/mensajes-sprint2";
import { pilotoHabilitado } from "../../../../../../lib/mype/publicacion";
import { createClient } from "../../../../../../lib/supabase/server";

// RLS decide quién puede leer la boleta.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string; boleta: string }> }) {
  const { id, boleta } = await params;
  if (!pilotoHabilitado() || !UUID.test(id) || !UUID.test(boleta)) return new Response("No encontrado", { status: 404 });
  const supabase = await createClient();
  const { data } = await supabase.from("boletas").select("periodo,contenido,hash_sha256,estado").eq("id_boleta", boleta).eq("id_empresa", id).maybeSingle();
  if (!data || data.estado === "ANULADA") return new Response("No encontrado", { status: 404 });
  return new Response(pdfBoleta(data.contenido, data.hash_sha256), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="boleta-${data.periodo.slice(0, 7)}.pdf"`, "Cache-Control": "private, no-store" },
  });
}
