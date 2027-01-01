import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { diasHabiles, hoyLima } from "../../../../lib/alertas";
import { soles } from "../../../../lib/mensajes-sprint2";
import { nombreMes } from "../../../../lib/mensajes-sprint3";
import { pilotoHabilitado } from "../../../../lib/mype/publicacion";
import { totales } from "../../../../lib/reporte";
import { Encabezado, botonSecundario, campo, etiqueta } from "../../ui";
import { PlanillaNoPublicada, SinAcceso, contextoEmpresa } from "../../ui-planillas";
import { costos } from "./datos";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ planilla?: string }> };

const Dato = ({ titulo, valor }: { titulo: string; valor: string }) => (
  <div className="rounded-2xl border border-line bg-surface p-4"><dt className="text-sm text-muted">{titulo}</dt><dd className="mt-1 text-2xl font-extrabold">{valor}</dd></div>
);

// HU063 a HU065.
async function Contenido({ params, searchParams }: Props) {
  await connection();
  const [{ id }, { planilla }] = await Promise.all([params, searchParams]);
  if (!pilotoHabilitado()) return <PlanillaNoPublicada />;
  const { supabase, empresa, rol } = await contextoEmpresa(id);
  if (!["DUENO", "RRHH", "CONTADOR"].includes(rol)) return <SinAcceso />;
  const [planillas, activos, alertas] = await Promise.all([
    supabase.from("planillas").select("id_planilla,periodo,estado").eq("id_empresa", id).order("periodo", { ascending: false }),
    supabase.from("trabajadores").select("id_trabajador", { count: "exact", head: true }).eq("id_empresa", id).eq("estado", "ACTIVO"),
    supabase.from("alertas").select("fecha_limite,dias_aviso").eq("id_empresa", id).eq("estado", "PENDIENTE"),
  ]);
  if (planillas.error || activos.error || alertas.error) throw new Error("No se pudo cargar el panel.");
  const elegida = (planillas.data ?? []).find(p => p.id_planilla === planilla) ?? planillas.data?.[0];
  const filas = elegida ? await costos(supabase, elegida.id_planilla) : [];
  const total = totales(filas);
  const hoy = hoyLima();
  const porVencer = (alertas.data ?? []).filter(a => diasHabiles(hoy, a.fecha_limite) <= a.dias_aviso).length;
  const mayor = Math.max(1, ...filas.map(f => f.ingresos + f.aportes));

  return (
    <main className="min-h-screen px-4 py-8">
      <div className="mx-auto max-w-3xl space-y-5">
        <Encabezado grupo={empresa.razon_social} titulo="Panel" texto="Cuánto cuesta tu planilla y qué está por vencer." />
        {porVencer > 0 && <Link href={`/empresas/${id}/alertas`} className="block rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm font-bold text-amber-900">Tienes {porVencer} {porVencer === 1 ? "obligación por vencer o vencida" : "obligaciones por vencer o vencidas"}. Ver alertas →</Link>}
        {!elegida ? <p className="rounded-2xl border border-line bg-surface p-5 text-sm">Todavía no hay planillas. <Link className="font-bold text-brand underline" href={`/empresas/${id}/planillas`}>Calcula la primera</Link>.</p> : (<>
          <form className="flex flex-wrap items-end gap-3">
            <label className={etiqueta}>Periodo<select name="planilla" defaultValue={elegida.id_planilla} className={campo}>{planillas.data!.map(p => <option key={p.id_planilla} value={p.id_planilla}>{nombreMes(p.periodo)}{p.estado === "BORRADOR" ? " (borrador)" : ""}</option>)}</select></label>
            <button className={botonSecundario}>Buscar</button>
          </form>
          <dl className="grid gap-3 sm:grid-cols-3">
            <Dato titulo="Costo total" valor={soles(total.ingresos + total.aportes)} />
            <Dato titulo="Neto a pagar" valor={soles(total.neto)} />
            <Dato titulo="Trabajadores activos" valor={String(activos.count ?? 0)} />
          </dl>
          <section className="space-y-3 rounded-2xl border border-line bg-surface p-5 text-sm" aria-label="Costo por trabajador">
            <h2 className="text-base font-bold">Costo por trabajador</h2>
            {filas.map(f => (
              <div key={f.trabajador}>
                <p className="flex justify-between gap-3"><span>{f.trabajador}</span><strong>{soles(f.ingresos + f.aportes)}</strong></p>
                <div className="mt-1 h-2 rounded-full bg-brand-soft" aria-hidden><div className="h-2 rounded-full bg-brand" style={{ width: `${((f.ingresos + f.aportes) / mayor) * 100}%` }} /></div>
              </div>
            ))}
          </section>
          <div className="flex flex-wrap gap-3">
            <a className={botonSecundario} href={`/empresas/${id}/panel/reporte?planilla=${elegida.id_planilla}&formato=xlsx`}>Descargar Excel</a>
            <a className={botonSecundario} href={`/empresas/${id}/panel/reporte?planilla=${elegida.id_planilla}&formato=pdf`}>Descargar PDF</a>
          </div>
        </>)}
      </div>
    </main>
  );
}

export default function Page(props: Props) {
  return <Suspense fallback={<p className="p-8 text-sm">Cargando panel…</p>}><Contenido {...props} /></Suspense>;
}
