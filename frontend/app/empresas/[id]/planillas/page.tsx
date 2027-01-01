import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { MES, mesActual, nombreMes } from "../../../../lib/mensajes-sprint3";
import { soles } from "../../../../lib/mensajes-sprint2";
import { pilotoHabilitado } from "../../../../lib/mype/publicacion";
import { calcularPlanilla } from "../../planilla-actions";
import { Encabezado, Migas, botonPrimario, botonSecundario, campo, etiqueta } from "../../ui";
import { AvisosPlanilla, PlanillaNoPublicada, SinAcceso, contextoEmpresa } from "../../ui-planillas";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ mes?: string; estado?: string; error?: string }> };

// HU029 Calcular y HU030 Buscar planillas.
async function Contenido({ params, searchParams }: Props) {
  await connection();
  const [{ id }, { mes, estado, error }] = await Promise.all([params, searchParams]);
  if (!pilotoHabilitado()) return <PlanillaNoPublicada />;
  const { supabase, empresa, rol } = await contextoEmpresa(id);
  if (!["DUENO", "RRHH", "CONTADOR"].includes(rol)) return <SinAcceso />;
  let consulta = supabase.from("planillas").select("id_planilla,periodo,estado,total_neto,total_aportes").eq("id_empresa", id).order("periodo", { ascending: false });
  const buscado = mes && MES.test(mes) ? mes : "";
  if (buscado) consulta = consulta.eq("periodo", `${buscado}-01`);
  const { data, error: fallo } = await consulta;
  if (fallo) throw new Error("No se pudieron consultar las planillas.");

  return (
    <main className="min-h-screen bg-[#f5f6fb] px-4 py-8 text-slate-900">
      <div className="mx-auto max-w-3xl space-y-5">
        <Migas items={[{ href: "/empresas", label: "← Mis empresas" }, { href: `/empresas/${id}/novedades`, label: "Novedades del mes" }]} />
        <Encabezado grupo={empresa.razon_social} titulo="Planillas" />
        <AvisosPlanilla estado={estado} error={error} />
        {(rol === "DUENO" || rol === "CONTADOR") && (
          <form action={calcularPlanilla} className="flex flex-wrap items-end gap-3 rounded-2xl border bg-white p-5">
            <input type="hidden" name="empresa" value={id} />
            <label className={etiqueta}>Mes a calcular<input type="month" name="mes" defaultValue={mesActual()} required className={campo} /></label>
            <button className={botonPrimario}>Calcular planilla</button>
          </form>
        )}
        <form role="search" className="flex flex-wrap items-end gap-3">
          <label className={etiqueta}>Buscar por mes<input type="month" name="mes" defaultValue={buscado} className={campo} /></label>
          <button className={botonSecundario}>Buscar</button>
          {buscado && <Link href={`/empresas/${id}/planillas`} className="text-sm underline">Ver todas</Link>}
        </form>
        {(data ?? []).length === 0 && <p className="rounded-2xl border bg-white p-5 text-sm">No hay planillas para mostrar.</p>}
        {(data ?? []).map(p => (
          <Link key={p.id_planilla} href={`/empresas/${id}/planillas/${p.id_planilla}`} className="block rounded-2xl border bg-white p-4 text-sm hover:border-[#4a55db]">
            <span className="text-base font-bold capitalize">{nombreMes(p.periodo)}</span> · {p.estado}
            <span className="block text-slate-600">Neto {soles(p.total_neto)} · Aportes del empleador {soles(p.total_aportes)}</span>
          </Link>
        ))}
      </div>
    </main>
  );
}

export default function Page(props: Props) {
  return <Suspense fallback={<p className="p-8 text-sm">Cargando planillas…</p>}><Contenido {...props} /></Suspense>;
}
