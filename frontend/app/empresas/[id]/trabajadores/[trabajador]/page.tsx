import { Suspense } from "react";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { createClient } from "../../../../../lib/supabase/server";
import { UUID, fechaPe, soles } from "../../../../../lib/mensajes-sprint2";
import { darBajaTrabajador, modificarCondiciones } from "../../../actions";
import { Avisos, Encabezado, Migas, MOTIVOS_CESE, REGIMEN_TRABAJADOR, botonPrimario, campo, etiqueta } from "../../../ui";
import CamposCondiciones from "../campos-condiciones";

type Props = { params: Promise<{ id: string; trabajador: string }>; searchParams: Promise<{ estado?: string; error?: string }> };
type Historial = { id_historial: string; vigente_desde: string; vigente_hasta: string | null; regimen_trabajador: string; sueldo_basico: number; sistema_pension: string; codigo_afp: string | null; tipo_comision: string | null; cargo: string };

// Ficha del trabajador: HU019 · Modificar condiciones y HU020 · Dar de baja.
async function Contenido({ params, searchParams }: Props) {
  await connection();
  const [{ id, trabajador }, { estado, error }] = await Promise.all([params, searchParams]);
  if (!UUID.test(id) || !UUID.test(trabajador)) notFound();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/Lima" });
  const [{ data: t }, { data: rol }, { data: rmv }] = await Promise.all([
    supabase.from("trabajadores")
      .select("id_trabajador,id_empresa,tipo_documento,numero_documento,nombres,apellidos,fecha_ingreso,fecha_cese,motivo_cese,tiene_hijos,estado,historial_laboral(id_historial,vigente_desde,vigente_hasta,regimen_trabajador,sueldo_basico,sistema_pension,codigo_afp,tipo_comision,cargo)")
      .eq("id_trabajador", trabajador).eq("id_empresa", id).maybeSingle(),
    supabase.rpc("mi_rol_en_empresa", { p_id_empresa: id }),
    supabase.rpc("rmv_vigente", { p_fecha: hoy }),
  ]);
  if (!t) notFound();
  const historial = [...(t.historial_laboral as Historial[])].sort((a, b) => b.vigente_desde.localeCompare(a.vigente_desde));
  const h = historial[0];
  const puedeEditar = (rol === "DUENO" || rol === "RRHH") && t.estado === "ACTIVO";
  const [a, m] = hoy.split("-").map(Number);
  const primeroProximoMes = `${m === 12 ? a + 1 : a}-${String(m === 12 ? 1 : m + 1).padStart(2, "0")}-01`;
  return (
    <>
      <Encabezado grupo="Ficha del trabajador" titulo={`${t.apellidos}, ${t.nombres}`} texto={`${t.tipo_documento} ${t.numero_documento} · Ingreso ${fechaPe(t.fecha_ingreso)}${t.tiene_hijos ? " · Con asignación familiar" : ""}`} />
      {t.estado === "BAJA" && <p className="rounded-xl border border-slate-300 bg-slate-100 p-3 text-sm">De baja desde el {fechaPe(t.fecha_cese)} ({MOTIVOS_CESE[t.motivo_cese ?? ""] ?? t.motivo_cese}). Ya no se incluirá en las planillas siguientes.</p>}
      <Avisos estado={estado} error={error} />
      <section className="rounded-2xl border bg-surface p-5 shadow-sm">
        <h2 className="text-lg font-bold">Historial de condiciones</h2>
        <p className="mt-1 text-sm text-slate-600">Cada cambio crea una versión nueva desde una fecha; las anteriores no se modifican, así las planillas pasadas no cambian.</p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase text-slate-500"><tr><th className="py-2 pr-3">Desde</th><th className="pr-3">Hasta</th><th className="pr-3">Cargo</th><th className="pr-3 text-right">Sueldo</th><th className="pr-3">Pensión</th><th>Régimen</th></tr></thead>
            <tbody>
              {historial.map(x => (
                <tr key={x.id_historial} className="border-t">
                  <td className="py-2 pr-3">{fechaPe(x.vigente_desde)}</td>
                  <td className="pr-3">{x.vigente_hasta ? fechaPe(x.vigente_hasta) : <span className="font-bold text-emerald-700">Vigente</span>}</td>
                  <td className="pr-3">{x.cargo}</td>
                  <td className="pr-3 text-right">{soles(x.sueldo_basico)}</td>
                  <td className="pr-3">{x.sistema_pension === "AFP" ? `AFP ${x.codigo_afp} (${x.tipo_comision === "FLUJO" ? "flujo" : "mixta"})` : "ONP"}</td>
                  <td>{REGIMEN_TRABAJADOR[x.regimen_trabajador] ?? x.regimen_trabajador}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      {puedeEditar && h && (
        <>
          <details open={Boolean(error)} className="rounded-2xl border bg-surface p-5 shadow-sm">
            <summary className="cursor-pointer text-base font-bold">Modificar sueldo, cargo o pensión</summary>
            <form action={modificarCondiciones} className="mt-4 space-y-4">
              <input type="hidden" name="empresa" value={id} /><input type="hidden" name="trabajador" value={t.id_trabajador} />
              <label className={etiqueta}>Desde
                <input type="date" name="vigente_desde" required defaultValue={primeroProximoMes} className={campo + " max-w-xs"} />
              </label>
              <CamposCondiciones cargo={h.cargo} sueldo={String(h.sueldo_basico)} sistema={h.sistema_pension} afp={h.codigo_afp ?? ""} comision={h.tipo_comision ?? ""} rmv={rmv ? Number(rmv) : null} />
              <button type="submit" className={botonPrimario}>Guardar cambio</button>
            </form>
          </details>
          <details className="rounded-2xl border border-red-200 bg-surface p-5">
            <summary className="cursor-pointer text-base font-bold text-red-700">Dar de baja</summary>
            <form action={darBajaTrabajador} className="mt-4 space-y-4">
              <input type="hidden" name="empresa" value={id} /><input type="hidden" name="trabajador" value={t.id_trabajador} />
              <div className="grid gap-4 sm:grid-cols-2">
                <label className={etiqueta}>Último día de trabajo<input type="date" name="fecha_cese" required className={campo} /></label>
                <label className={etiqueta}>Motivo
                  <select name="motivo" required defaultValue="RENUNCIA" className={campo}>
                    {Object.entries(MOTIVOS_CESE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </label>
              </div>
              <p className="text-xs text-slate-500">El trabajador no se borra: queda «de baja» con todo su historial, como exige la conservación de la planilla.</p>
              <button type="submit" className="rounded-xl bg-danger px-4 py-2.5 text-sm font-bold text-white">Confirmar baja</button>
            </form>
          </details>
        </>
      )}
    </>
  );
}

export default function FichaTrabajadorPage(props: Props) {
  return (
    <main className="min-h-screen bg-canvas px-4 py-8 text-slate-900">
      <div className="mx-auto max-w-4xl space-y-5">
        <Suspense fallback={<p className="text-sm text-slate-500">Cargando…</p>}>
          {props.params.then(({ id }) => <Migas items={[{ href: `/empresas/${id}/trabajadores`, label: "← Trabajadores" }]} />)}
        </Suspense>
        <Suspense fallback={<p className="text-sm text-slate-500">Cargando ficha…</p>}><Contenido {...props} /></Suspense>
      </div>
    </main>
  );
}
