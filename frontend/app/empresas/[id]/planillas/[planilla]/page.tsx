import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { nombreMes } from "../../../../../lib/mensajes-sprint3";
import { UUID, soles } from "../../../../../lib/mensajes-sprint2";
import { pilotoHabilitado } from "../../../../../lib/mype/publicacion";
import { aprobarPlanilla, eliminarPlanilla, recalcularPlanilla } from "../../../planilla-actions";
import { Encabezado, Migas, botonPrimario, botonSecundario } from "../../../ui";
import { AvisosPlanilla, PlanillaNoPublicada, SinAcceso, contextoEmpresa } from "../../../ui-planillas";

type Props = { params: Promise<{ id: string; planilla: string }>; searchParams: Promise<{ estado?: string; error?: string }> };
type Linea = { codigo_concepto: string; base_calculo: number | null; tasa: number | null; monto: number; conceptos_planilla: { descripcion: string; tipo: string; orden: number } };
type Detalle = {
  id_detalle: string; dias_laborados: number; total_ingresos: number; total_descuentos: number; neto_a_pagar: number; aporte_empleador: number;
  aviso: string | null; sustento_quinta: { renta_ordinaria: number; extraordinario: number; deduccion: number; impuesto_anual: number; retenido_descontable: number };
  trabajadores: { nombres: string; apellidos: string }; detalle_concepto: Linea[];
};

// HU030 a HU033 · Ver, recalcular, eliminar y aprobar.
async function Contenido({ params, searchParams }: Props) {
  await connection();
  const [{ id, planilla }, { estado, error }] = await Promise.all([params, searchParams]);
  if (!pilotoHabilitado()) return <PlanillaNoPublicada />;
  if (!UUID.test(planilla)) notFound();
  const { supabase, empresa, rol } = await contextoEmpresa(id);
  if (!["DUENO", "RRHH", "CONTADOR"].includes(rol)) return <SinAcceso />;
  const { data: p } = await supabase.from("planillas").select("periodo,estado,total_ingresos,total_descuentos,total_neto,total_aportes")
    .eq("id_planilla", planilla).eq("id_empresa", id).maybeSingle();
  if (!p) notFound();
  const [{ data, error: fallo }, { data: vieja }] = await Promise.all([
    supabase.from("detalle_planilla").select("id_detalle,dias_laborados,total_ingresos,total_descuentos,neto_a_pagar,aporte_empleador,aviso,sustento_quinta,trabajadores(nombres,apellidos),detalle_concepto(codigo_concepto,base_calculo,tasa,monto,conceptos_planilla(descripcion,tipo,orden))").eq("id_planilla", planilla),
    supabase.rpc("planilla_desactualizada", { p_id_planilla: planilla }),
  ]);
  if (fallo) throw new Error("No se pudo consultar el detalle.");
  const detalle = ((data ?? []) as unknown as Detalle[]).sort((a, b) => a.trabajadores.apellidos.localeCompare(b.trabajadores.apellidos));
  const borrador = p.estado === "BORRADOR";
  const ocultos = <><input type="hidden" name="empresa" value={id} /><input type="hidden" name="planilla" value={planilla} /></>;
  const confirmar = (texto: string) => (
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="confirmar" value="si" required />{texto}</label>
  );

  return (
    <main className="min-h-screen bg-canvas px-4 py-8 text-slate-900">
      <div className="mx-auto max-w-3xl space-y-5">
        <Migas items={[{ href: `/empresas/${id}/planillas`, label: "← Planillas" }, { href: `/empresas/${id}/novedades?mes=${p.periodo.slice(0, 7)}`, label: "Novedades del mes" }]} />
        <Encabezado grupo={empresa.razon_social} titulo={`Planilla de ${nombreMes(p.periodo)}`} texto={`Estado: ${p.estado}`} />
        <AvisosPlanilla estado={estado} error={error} />
        {vieja && <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Hay cambios posteriores al cálculo: recalcula antes de aprobar.</p>}
        <dl className="grid grid-cols-2 gap-3 rounded-2xl border bg-surface p-5 text-sm sm:grid-cols-4">
          {([["Ingresos", p.total_ingresos], ["Descuentos", p.total_descuentos], ["Neto a pagar", p.total_neto], ["Aportes empleador", p.total_aportes]] as const).map(([t, v]) =>
            <div key={t}><dt className="text-slate-500">{t}</dt><dd className="text-lg font-bold">{soles(v)}</dd></div>)}
        </dl>
        {detalle.map(d => (
          <article key={d.id_detalle} className="rounded-2xl border bg-surface p-4 text-sm">
            <p className="font-bold">{d.trabajadores.apellidos}, {d.trabajadores.nombres}</p>
            <p>{d.dias_laborados} días · Neto <strong>{soles(d.neto_a_pagar)}</strong></p>
            {d.aviso && <p className="mt-1 text-amber-800">{d.aviso}</p>}
            <details className="mt-2">
              <summary className="cursor-pointer font-semibold text-brand">Ver cómo se calculó</summary>
              <div className="overflow-x-auto">
                <table className="mt-2 w-full text-left">
                  <thead><tr><th>Código</th><th>Concepto</th><th>Base</th><th>Tasa</th><th className="text-right">Monto</th></tr></thead>
                  <tbody>{[...d.detalle_concepto].sort((a, b) => a.conceptos_planilla.orden - b.conceptos_planilla.orden).map(l => (
                    <tr key={l.codigo_concepto} className="border-t">
                      <td>{l.codigo_concepto}</td><td>{l.conceptos_planilla.descripcion}</td>
                      <td>{l.base_calculo === null ? "—" : soles(l.base_calculo)}</td>
                      <td>{l.tasa === null ? "—" : `${(l.tasa * 100).toFixed(2)} %`}</td>
                      <td className="text-right">{soles(l.monto)}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
              {d.sustento_quinta.impuesto_anual > 0 && <p className="mt-2 text-slate-600">
                Quinta: renta anual proyectada {soles(d.sustento_quinta.renta_ordinaria + d.sustento_quinta.extraordinario)}, deducción {soles(d.sustento_quinta.deduccion)}, impuesto anual {soles(d.sustento_quinta.impuesto_anual)}, ya retenido {soles(d.sustento_quinta.retenido_descontable)}.
              </p>}
            </details>
          </article>
        ))}
        {borrador && (rol === "DUENO" || rol === "CONTADOR") && (
          <form action={recalcularPlanilla}>{ocultos}<button className={botonSecundario}>Recalcular</button></form>
        )}
        {borrador && rol === "DUENO" && (<>
          <form action={aprobarPlanilla} className="space-y-2 rounded-2xl border bg-surface p-4">
            {ocultos}{confirmar("Revisé los importes; al aprobar ya no se podrá modificar.")}
            <button className={botonPrimario}>Aprobar planilla</button>
          </form>
          <form action={eliminarPlanilla} className="space-y-2 rounded-2xl border border-red-200 bg-surface p-4">
            {ocultos}{confirmar("Quiero eliminar este borrador. Las novedades se conservan.")}
            <button className="text-sm font-semibold text-red-700 underline">Eliminar borrador</button>
          </form>
        </>)}
      </div>
    </main>
  );
}

export default function Page(props: Props) {
  return <Suspense fallback={<p className="p-8 text-sm">Cargando planilla…</p>}><Contenido {...props} /></Suspense>;
}
