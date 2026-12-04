import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "../../../lib/supabase/server";
import { FECHA, fechaPe } from "../../../lib/mensajes-sprint2";
import { Avisos, Encabezado, Migas, botonPrimario, campo, etiqueta } from "../../empresas/ui";
import { eliminarParametro, modificarParametro, registrarParametro } from "./actions";

type Props = { searchParams: Promise<{ estado?: string; error?: string; fecha?: string; codigo?: string }> };
type Parametro = { codigo: string; vigente_desde: string; vigente_hasta: string; valor: number; unidad: string; fuente_url: string; descripcion: string };

const valorTexto = (p: Parametro) => p.unidad === "PEN"
  ? `S/ ${Number(p.valor).toLocaleString("es-PE", { minimumFractionDigits: 2 })}`
  : `${(Number(p.valor) * 100).toLocaleString("es-PE", { maximumFractionDigits: 2 })} %`;

// HU021 a HU024 · Parámetros legales con vigencia (RMV, UIT, EsSalud, asignación familiar, horas extra).
async function Contenido({ searchParams }: Props) {
  await connection();
  const { estado, error, fecha, codigo } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/Lima" });
  const { data: esAdmin } = await supabase.rpc("es_aprobador_laboral");
  // HU022 · Buscar por fecha de vigencia y por código.
  const fechaFiltro = fecha && FECHA.test(fecha) ? fecha : "";
  const codigoFiltro = (codigo ?? "").toUpperCase().replace(/[^A-Z0-9_]/g, "").slice(0, 40);
  let consulta = supabase.from("demo_parametros_legales_referencia")
    .select("codigo,vigente_desde,vigente_hasta,valor,unidad,fuente_url,descripcion").order("codigo").order("vigente_desde", { ascending: false });
  if (fechaFiltro) consulta = consulta.lte("vigente_desde", fechaFiltro).gt("vigente_hasta", fechaFiltro);
  if (codigoFiltro) consulta = consulta.eq("codigo", codigoFiltro);
  const { data, error: errorLista } = await consulta;
  if (errorLista) throw new Error("No se pudieron consultar los parámetros legales.");
  const lista = (data ?? []) as Parametro[];
  return (
    <>
      <Avisos estado={estado} error={error} />
      {!esAdmin && <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Puedes consultar los parámetros. Solo el administrador normativo puede registrarlos o cambiarlos.</p>}
      <form role="search" action="/admin/parametros-legales" className="flex flex-wrap items-end gap-3 rounded-2xl border bg-white p-4">
        <label className={etiqueta}>Vigentes al<input type="date" name="fecha" defaultValue={fechaFiltro} className={campo} /></label>
        <label className={etiqueta}>Código<input name="codigo" defaultValue={codigoFiltro} placeholder="RMV, UIT…" className={campo} /></label>
        <button type="submit" className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold">Buscar</button>
        {(fechaFiltro || codigoFiltro) && <Link href="/admin/parametros-legales" className="pb-2.5 text-sm text-[#4a55db] underline">Ver todos</Link>}
      </form>
      <div className="space-y-3">
        {lista.length === 0 && <p className="rounded-xl border bg-white p-4 text-sm text-slate-500">No hay parámetros para ese criterio.</p>}
        {lista.map(p => {
          const vigente = p.vigente_desde <= hoy && p.vigente_hasta > hoy;
          const futuro = p.vigente_desde > hoy;
          return (
            <article key={`${p.codigo}-${p.vigente_desde}`} className="rounded-2xl border bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-bold">{p.codigo} <span className="ml-2 text-lg text-[#4a55db]">{valorTexto(p)}</span></h2>
                <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${vigente ? "bg-emerald-100 text-emerald-800" : futuro ? "bg-sky-100 text-sky-800" : "bg-slate-100 text-slate-600"}`}>{vigente ? "Vigente" : futuro ? "Futuro" : "Histórico"}</span>
              </div>
              <p className="mt-1 text-sm text-slate-600">Del {fechaPe(p.vigente_desde)} al {fechaPe(p.vigente_hasta)} (fin no incluido) · {p.descripcion}</p>
              <a href={p.fuente_url} target="_blank" rel="noreferrer" className="mt-1 inline-block break-all text-xs text-[#4a55db] underline">{p.fuente_url}</a>
              {esAdmin && (
                <div className="mt-3 flex flex-wrap gap-3">
                  <details className="text-sm">
                    <summary className="cursor-pointer font-semibold text-[#4a55db]">Modificar</summary>
                    <form action={modificarParametro} className="mt-2 grid gap-3 rounded-xl border p-3 sm:grid-cols-2">
                      <input type="hidden" name="codigo" value={p.codigo} /><input type="hidden" name="vigente_desde" value={p.vigente_desde} />
                      <label className={etiqueta}>Valor<input name="valor" type="number" step="0.0001" min={0} defaultValue={p.valor} readOnly={!futuro} className={campo + (futuro ? "" : " bg-slate-100")} /></label>
                      <label className={etiqueta}>Fin de vigencia<input type="date" name="vigente_hasta" defaultValue={p.vigente_hasta} className={campo} /></label>
                      <label className={etiqueta + " sm:col-span-2"}>Enlace de la norma<input name="fuente_url" defaultValue={p.fuente_url} className={campo} /></label>
                      <label className={etiqueta + " sm:col-span-2"}>Descripción<input name="descripcion" defaultValue={p.descripcion} className={campo} /></label>
                      {!futuro && <p className="text-xs text-slate-500 sm:col-span-2">Ya entró en vigencia: el valor no se cambia. Para un valor nuevo, registra otro parámetro desde otra fecha.</p>}
                      <button type="submit" className={botonPrimario + " sm:col-span-2 sm:w-fit"}>Guardar</button>
                    </form>
                  </details>
                  {futuro && (
                    <details className="text-sm">
                      <summary className="cursor-pointer font-semibold text-red-700">Eliminar</summary>
                      <form action={eliminarParametro} className="mt-2 space-y-2 rounded-xl border border-red-200 p-3">
                        <input type="hidden" name="codigo" value={p.codigo} /><input type="hidden" name="vigente_desde" value={p.vigente_desde} />
                        <label className={etiqueta}>Motivo<input name="motivo" required minLength={5} placeholder="Registrado por error…" className={campo} /></label>
                        <button type="submit" className="rounded-xl bg-red-700 px-4 py-2 text-sm font-bold text-white">Confirmar eliminación</button>
                      </form>
                    </details>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>
      {esAdmin && (
        <details id="nuevo" open={Boolean(error)} className="rounded-2xl border bg-white p-5 shadow-sm">
          <summary className="cursor-pointer text-base font-bold">+ Registrar parámetro</summary>
          <form action={registrarParametro} className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className={etiqueta}>Código<input name="codigo" required placeholder="RMV" className={campo} /></label>
            <label className={etiqueta}>Unidad
              <select name="unidad" className={campo}><option value="PEN">Soles (PEN)</option><option value="FRACCION">Tasa (fracción)</option><option value="RECARGO">Recargo (fracción)</option></select>
            </label>
            <label className={etiqueta}>Valor<input name="valor" required type="number" step="0.0001" min={0} className={campo} /></label>
            <span />
            <label className={etiqueta}>Vigente desde<input type="date" name="vigente_desde" required className={campo} /></label>
            <label className={etiqueta}>Hasta (no incluido)<input type="date" name="vigente_hasta" required className={campo} /></label>
            <label className={etiqueta + " sm:col-span-2"}>Enlace de la norma (https)<input name="fuente_url" required placeholder="https://www.gob.pe/…" className={campo} /></label>
            <label className={etiqueta + " sm:col-span-2"}>Descripción<input name="descripcion" required minLength={5} placeholder="D. S. que fija la RMV…" className={campo} /></label>
            <button type="submit" className={botonPrimario + " sm:w-fit"}>Registrar</button>
          </form>
        </details>
      )}
    </>
  );
}

export default function ParametrosLegalesPage(props: Props) {
  return (
    <main className="min-h-screen bg-[#f5f6fb] px-4 py-8 text-slate-900">
      <div className="mx-auto max-w-4xl space-y-5">
        <Migas items={[{ href: "/dashboard", label: "← Volver al panel" }, { href: "/admin/parametros", label: "Tasas de AFP y ONP" }]} />
        <Encabezado grupo="Administración normativa" titulo="Parámetros legales" texto="RMV, UIT, EsSalud, asignación familiar y recargos, cada uno con su vigencia y la norma que lo sustenta. Las tasas de AFP y ONP se aprueban en su propia pantalla." />
        <Suspense fallback={<p className="text-sm text-slate-500">Cargando parámetros…</p>}><Contenido {...props} /></Suspense>
      </div>
    </main>
  );
}
