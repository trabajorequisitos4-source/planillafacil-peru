import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { MES, TIPOS_NOVEDAD, mesActual, nombreMes } from "../../../../lib/mensajes-sprint3";
import { soles } from "../../../../lib/mensajes-sprint2";
import { pilotoHabilitado } from "../../../../lib/mype/publicacion";
import { eliminarNovedad, modificarNovedad, registrarNovedad } from "../../planilla-actions";
import { Encabezado, Migas, botonPrimario, botonSecundario, campo, etiqueta } from "../../ui";
import { AvisosPlanilla, PlanillaNoPublicada, SinAcceso, contextoEmpresa } from "../../ui-planillas";
import CamposNovedad from "./campos-novedad";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ mes?: string; q?: string; estado?: string; error?: string }> };
type Novedad = { id_novedad: string; tipo: string; cantidad: number | null; monto: number | null; observacion: string; trabajadores: { nombres: string; apellidos: string; numero_documento: string } };

// HU025 a HU028 · Novedades del mes.
async function Contenido({ params, searchParams }: Props) {
  await connection();
  const [{ id }, { mes: pedido, q, estado, error }] = await Promise.all([params, searchParams]);
  if (!pilotoHabilitado()) return <PlanillaNoPublicada />;
  const { supabase, empresa, rol } = await contextoEmpresa(id);
  if (!["DUENO", "RRHH", "CONTADOR"].includes(rol)) return <SinAcceso />;
  const mes = pedido && MES.test(pedido) ? pedido : mesActual();
  const puedeEditar = rol === "DUENO" || rol === "RRHH";
  const [lista, personal, planilla] = await Promise.all([
    supabase.from("novedades").select("id_novedad,tipo,cantidad,monto,observacion,trabajadores(nombres,apellidos,numero_documento)")
      .eq("id_empresa", id).eq("periodo", `${mes}-01`).eq("estado", "VIGENTE").order("fecha_creacion"),
    supabase.from("trabajadores").select("id_trabajador,nombres,apellidos").eq("id_empresa", id).order("apellidos"),
    supabase.from("planillas").select("estado").eq("id_empresa", id).eq("periodo", `${mes}-01`).maybeSingle(),
  ]);
  if (lista.error || personal.error) throw new Error("No se pudieron consultar las novedades.");
  const cerrado = Boolean(planilla.data && planilla.data.estado !== "BORRADOR");
  const busqueda = (q ?? "").trim().toLowerCase();
  const novedades = ((lista.data ?? []) as unknown as Novedad[]).filter(n =>
    !busqueda || `${n.trabajadores.nombres} ${n.trabajadores.apellidos} ${n.trabajadores.numero_documento}`.toLowerCase().includes(busqueda));
  const ocultos = (n?: string) => (<>
    <input type="hidden" name="empresa" value={id} /><input type="hidden" name="mes" value={mes} />
    {n && <input type="hidden" name="novedad" value={n} />}
  </>);

  return (
    <main className="min-h-screen bg-[#f5f6fb] px-4 py-8 text-slate-900">
      <div className="mx-auto max-w-3xl space-y-5">
        <Migas items={[{ href: "/empresas", label: "← Mis empresas" }, { href: `/empresas/${id}/planillas`, label: "Planillas" }]} />
        <Encabezado grupo={empresa.razon_social} titulo="Novedades del mes" texto={nombreMes(mes)} />
        <AvisosPlanilla estado={estado} error={error} />
        <form role="search" className="flex flex-wrap items-end gap-3">
          <label className={etiqueta}>Mes<input type="month" name="mes" defaultValue={mes} required className={campo} /></label>
          <label className={etiqueta}>Trabajador o DNI<input name="q" defaultValue={q ?? ""} className={campo} /></label>
          <button className={botonSecundario}>Buscar</button>
        </form>
        {cerrado && <p className="rounded-xl border bg-white p-3 text-sm">La planilla de este mes está aprobada: las novedades solo se consultan.</p>}
        {puedeEditar && !cerrado && (
          <form action={registrarNovedad} className="grid gap-3 rounded-2xl border bg-white p-5 sm:grid-cols-2">
            {ocultos()}
            <label className={etiqueta}>Trabajador
              <select name="trabajador" required className={campo}>
                {(personal.data ?? []).map(t => <option key={t.id_trabajador} value={t.id_trabajador}>{t.apellidos}, {t.nombres}</option>)}
              </select>
            </label>
            <CamposNovedad />
            <label className={etiqueta}>Observación (opcional)<input name="observacion" maxLength={200} className={campo} /></label>
            <button className={`${botonPrimario} sm:col-span-2`}>Registrar novedad</button>
          </form>
        )}
        {novedades.length === 0 && <p className="rounded-2xl border bg-white p-5 text-sm">No hay novedades para mostrar.</p>}
        {novedades.map(n => {
          const tipo = TIPOS_NOVEDAD[n.tipo];
          const soloDinero = n.monto !== null;
          return (
            <article key={n.id_novedad} className="rounded-2xl border bg-white p-4 text-sm">
              <p className="font-bold">{n.trabajadores.apellidos}, {n.trabajadores.nombres}</p>
              <p>{tipo?.nombre ?? n.tipo}: {soloDinero ? soles(n.monto!) : `${n.cantidad} ${tipo?.unidad}`}{n.observacion && ` · ${n.observacion}`}</p>
              {puedeEditar && !cerrado && (
                <details className="mt-2">
                  <summary className="cursor-pointer font-semibold text-[#4a55db]">Modificar o eliminar</summary>
                  <form action={modificarNovedad} className="mt-2 flex flex-wrap items-end gap-2">
                    {ocultos(n.id_novedad)}
                    <label className={etiqueta}>{soloDinero ? "Importe (S/)" : `Cantidad (${tipo?.unidad})`}
                      <input name={soloDinero ? "monto" : "cantidad"} type="number" min="0.01" step="0.01" required defaultValue={n.monto ?? n.cantidad ?? ""} className={campo} />
                    </label>
                    <label className={etiqueta}>Observación<input name="observacion" maxLength={200} defaultValue={n.observacion} className={campo} /></label>
                    <button className={botonSecundario}>Guardar</button>
                  </form>
                  <form action={eliminarNovedad} className="mt-2">
                    {ocultos(n.id_novedad)}
                    <button className="text-sm font-semibold text-red-700 underline">Eliminar novedad</button>
                  </form>
                </details>
              )}
            </article>
          );
        })}
        <Link href={`/empresas/${id}/planillas`} className="text-sm font-semibold text-[#4a55db] underline">Ir a calcular la planilla →</Link>
      </div>
    </main>
  );
}

export default function Page(props: Props) {
  return <Suspense fallback={<p className="p-8 text-sm">Cargando novedades…</p>}><Contenido {...props} /></Suspense>;
}
