import { UUID } from "../../../../../lib/mensajes-sprint2";
import { pilotoHabilitado } from "../../../../../lib/mype/publicacion";
import { createClient } from "../../../../../lib/supabase/server";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string; archivo: string }> }) {
  const { id, archivo } = await params;
  if (!pilotoHabilitado() || !UUID.test(id) || !UUID.test(archivo)) return new Response("No encontrado", { status: 404 });
  const supabase = await createClient();
  const { data: rol } = await supabase.rpc("mi_rol_en_empresa", { p_id_empresa: id });
  if (rol !== "DUENO" && rol !== "CONTADOR") return new Response("No encontrado", { status: 404 });
  const { data } = await supabase.from("exportaciones").select("nombre_archivo,contenido").eq("id_exportacion", archivo).eq("id_empresa", id).eq("estado", "VIGENTE").maybeSingle();
  if (!data) return new Response("No encontrado", { status: 404 });
  // Excel necesita la marca BOM para leer las tildes de un CSV; PLAME no la admite.
  const marca = data.nombre_archivo.startsWith("BANCO_") ? "\uFEFF" : "";
  return new Response(marca + data.contenido, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Content-Disposition": `attachment; filename="${data.nombre_archivo}"`, "Cache-Control": "private, no-store" },
  });
}
