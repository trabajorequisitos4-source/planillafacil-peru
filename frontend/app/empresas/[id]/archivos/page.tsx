import { Suspense } from "react";
import { connection } from "next/server";
import { nombreMes } from "../../../../lib/mensajes-sprint3";
import { pilotoHabilitado } from "../../../../lib/mype/publicacion";
import { eliminarArchivo, generarArchivo } from "../../boletas-actions";
import { Encabezado, botonPrimario, botonSecundario, campo, etiqueta } from "../../ui";
import { AvisosPlanilla, PlanillaNoPublicada, SinAcceso, contextoEmpresa } from "../../ui-planillas";

const TIPOS: Record<string, string> = {
  PLAME_REM: "PLAME: remuneraciones (.rem)", PLAME_JOR: "PLAME: jornada (.jor)", AFPNET: "AFPnet (.csv)", BANCO: "Pago por banco (.csv)",
};

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ tipo?: string; estado?: string; error?: string }> };

// HU055 a HU058.
async function Contenido({ params, searchParams }: Props) {
  await connection();
  const [{ id }, { tipo, estado, error }] = await Promise.all([params, searchParams]);
  if (!pilotoHabilitado()) return <PlanillaNoPublicada />;
  const { supabase, empresa, rol } = await contextoEmpresa(id);
  if (!["DUENO", "RRHH", "CONTADOR"].includes(rol)) return <SinAcceso />;
  const [planillas, archivos] = await Promise.all([
    supabase.from("planillas").select("id_planilla,periodo").eq("id_empresa", id).neq("estado", "BORRADOR").order("periodo", { ascending: false }),
    supabase.from("exportaciones").select("id_exportacion,id_planilla,tipo,nombre_archivo,filas,fecha").eq("id_empresa", id).eq("estado", "VIGENTE").order("fecha", { ascending: false }),
  ]);
  if (planillas.error || archivos.error) throw new Error("No se pudieron consultar los archivos.");
  const mes = new Map((planillas.data ?? []).map(p => [p.id_planilla, nombreMes(p.periodo)]));
  const filas = (archivos.data ?? []).filter(a => !tipo || a.tipo === tipo);
  const gestiona = rol === "DUENO" || rol === "CONTADOR";

  return (
    <main className="min-h-screen px-4 py-8">
      <div className="mx-auto max-w-3xl space-y-5">
        <Encabezado grupo={empresa.razon_social} titulo="Archivos para declarar y pagar" texto="PLAME, AFPnet y pago por banco, desde una planilla aprobada." />
        <AvisosPlanilla estado={estado} error={error} />
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          Valida cada archivo al importarlo en PLAME, AFPnet o tu banco: todavía no se probó en esos sistemas. Para AFPnet, completa antes el CUSPP.
        </p>
        {gestiona && ((planillas.data ?? []).length === 0
          ? <p className="rounded-2xl border border-line bg-surface p-5 text-sm">Primero aprueba una planilla.</p>
          : (
            <form action={generarArchivo} className="flex flex-wrap items-end gap-3 rounded-2xl border border-line bg-surface p-5">
              <input type="hidden" name="empresa" value={id} />
              <label className={etiqueta}>Planilla
                <select name="planilla" className={campo}>{planillas.data!.map(p => <option key={p.id_planilla} value={p.id_planilla}>{nombreMes(p.periodo)}</option>)}</select>
              </label>
              <label className={etiqueta}>Archivo
                <select name="tipo" className={campo}>{Object.entries(TIPOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
              </label>
              <button className={botonPrimario}>Generar</button>
            </form>
          ))}
        <form role="search" className="flex flex-wrap items-end gap-3">
          <label className={etiqueta}>Tipo
            <select name="tipo" defaultValue={tipo ?? ""} className={campo}>
              <option value="">Todos</option>
              {Object.entries(TIPOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <button className={botonSecundario}>Buscar</button>
        </form>
        {filas.length === 0 && <p className="rounded-2xl border border-line bg-surface p-5 text-sm">No hay archivos generados.</p>}
        {filas.map(a => (
          <article key={a.id_exportacion} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-4 text-sm">
            <div><p className="font-bold">{TIPOS[a.tipo]}</p>
              <p className="text-muted">{mes.get(a.id_planilla)} · {a.filas} filas · {new Date(a.fecha).toLocaleString("es-PE", { timeZone: "America/Lima" })}</p></div>
            {gestiona && (
              <div className="flex items-center gap-4">
                <a href={`/empresas/${id}/archivos/${a.id_exportacion}`} className="font-bold text-brand underline">Descargar</a>
                <form action={eliminarArchivo}>
                  <input type="hidden" name="empresa" value={id} /><input type="hidden" name="archivo" value={a.id_exportacion} />
                  <button className="font-semibold text-red-700 underline">Eliminar</button>
                </form>
              </div>
            )}
          </article>
        ))}
      </div>
    </main>
  );
}

export default function Page(props: Props) {
  return <Suspense fallback={<p className="p-8 text-sm">Cargando archivos…</p>}><Contenido {...props} /></Suspense>;
}
