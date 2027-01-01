import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { soles } from "../../../../lib/mensajes-sprint2";
import { nombreMes } from "../../../../lib/mensajes-sprint3";
import { pilotoHabilitado } from "../../../../lib/mype/publicacion";
import { emitirBoletas } from "../../boletas-actions";
import { Encabezado, botonPrimario, botonSecundario, campo, etiqueta } from "../../ui";
import { AvisosPlanilla, PlanillaNoPublicada, SinAcceso, contextoEmpresa } from "../../ui-planillas";

type Filtro = { trabajador?: string; periodo?: string; estado?: string; error?: string };
type Props = { params: Promise<{ id: string }>; searchParams: Promise<Filtro> };

// HU051 Buscar · HU050 Emitir.
async function Contenido({ params, searchParams }: Props) {
  await connection();
  const [{ id }, { trabajador, periodo, estado, error }] = await Promise.all([params, searchParams]);
  if (!pilotoHabilitado()) return <PlanillaNoPublicada />;
  const { supabase, empresa, rol } = await contextoEmpresa(id);
  if (!["DUENO", "RRHH", "CONTADOR"].includes(rol)) return <SinAcceso />;
  const [planillas, boletas] = await Promise.all([
    supabase.from("planillas").select("id_planilla,periodo").eq("id_empresa", id).neq("estado", "BORRADOR").order("periodo", { ascending: false }),
    supabase.from("boletas").select("id_boleta,id_trabajador,periodo,contenido,estado,fecha_acuse").eq("id_empresa", id).order("periodo", { ascending: false }),
  ]);
  if (planillas.error || boletas.error) throw new Error("No se pudieron consultar las boletas.");
  const todas = boletas.data ?? [];
  const personas = new Map(todas.map(b => [b.id_trabajador, b.contenido.trabajador as string]));
  const meses = [...new Set(todas.map(b => b.periodo.slice(0, 7)))];
  const filas = todas.filter(b => (!trabajador || b.id_trabajador === trabajador) && (!periodo || b.periodo.startsWith(periodo)));

  return (
    <main className="min-h-screen px-4 py-8">
      <div className="mx-auto max-w-3xl space-y-5">
        <Encabezado grupo={empresa.razon_social} titulo="Boletas" texto="Emite las boletas de una planilla aprobada y compártelas con cada trabajador." />
        <AvisosPlanilla estado={estado} error={error} />
        {(rol === "DUENO" || rol === "CONTADOR") && ((planillas.data ?? []).length === 0
          ? <p className="rounded-2xl border border-line bg-surface p-5 text-sm">Primero aprueba una planilla.</p>
          : (
            <form action={emitirBoletas} className="flex flex-wrap items-end gap-3 rounded-2xl border border-line bg-surface p-5">
              <input type="hidden" name="empresa" value={id} />
              <label className={etiqueta}>Planilla aprobada
                <select name="planilla" className={campo}>{planillas.data!.map(p => <option key={p.id_planilla} value={p.id_planilla}>{nombreMes(p.periodo)}</option>)}</select>
              </label>
              <button className={botonPrimario}>Emitir boletas</button>
            </form>
          ))}
        <form role="search" className="flex flex-wrap items-end gap-3">
          <label className={etiqueta}>Trabajador
            <select name="trabajador" defaultValue={trabajador ?? ""} className={campo}>
              <option value="">Todos</option>
              {[...personas].map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label className={etiqueta}>Mes
            <select name="periodo" defaultValue={periodo ?? ""} className={campo}>
              <option value="">Todos</option>
              {meses.map(m => <option key={m} value={m}>{nombreMes(m)}</option>)}
            </select>
          </label>
          <button className={botonSecundario}>Buscar</button>
        </form>
        {filas.length === 0 && <p className="rounded-2xl border border-line bg-surface p-5 text-sm">No hay boletas para mostrar.</p>}
        {filas.map(b => (
          <Link key={b.id_boleta} href={`/empresas/${id}/boletas/${b.id_boleta}`}
            className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-surface p-4 text-sm hover:border-brand">
            <span><span className="block text-base font-bold">{b.contenido.trabajador}</span>
              <span className="text-muted">{nombreMes(b.periodo)} · {b.estado === "ANULADA" ? "Anulada" : b.fecha_acuse ? "Abierta por el trabajador" : b.estado === "ENVIADA" ? "Enlace creado" : "Emitida"}</span></span>
            <span className="text-lg font-extrabold">{soles(b.contenido.neto)}</span>
          </Link>
        ))}
      </div>
    </main>
  );
}

export default function Page(props: Props) {
  return <Suspense fallback={<p className="p-8 text-sm">Cargando boletas…</p>}><Contenido {...props} /></Suspense>;
}
