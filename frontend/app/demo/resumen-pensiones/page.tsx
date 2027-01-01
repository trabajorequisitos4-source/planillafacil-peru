import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import Link from "next/link";
import { createClient } from "../../../lib/supabase/server";

type Props = { searchParams: Promise<{ periodo?: string }> };

type Calculo = {
  id_trabajador: string;
  nombres: string;
  apellidos: string;
  sistema_pension: string;
  afp: string | null;
  tipo_comision: string | null;
  remuneracion_bruta: number | string;
  aporte_fondo: number | string;
  prima_seguro: number | string;
  comision_sueldo: number | string;
  descuento_total: number | string;
  neto_estimado: number | string;
  comision_anual_saldo_pct: number | string | null;
};

const dinero = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
});

function etiquetaRegimen(c: Calculo) {
  if (c.sistema_pension === "ONP") return "ONP";
  return `AFP ${c.afp ?? "sin asignar"} · ${c.tipo_comision ?? ""}`;
}

async function Contenido({ searchParams }: Props) {
  await connection();
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");

  const { periodo: parametro } = await searchParams;
  const periodo = parametro ?? "2026-11";
  const formatoCorrecto = /^\d{4}-(0[1-9]|1[0-2])$/.test(periodo);

  const { data: puedeUsar, error: demoError } =
    await supabase.rpc("puede_usar_demo");
  if (demoError) {
    throw new Error("No se pudo comprobar el acceso a la demostración.");
  }

  let filas: Calculo[] = [];
  let advertencia = "";
  if (puedeUsar !== true) {
    advertencia = "Necesitas una prueba gratuita activa para hacer una nueva simulación.";
  } else if (!formatoCorrecto) {
    advertencia = "Selecciona un mes válido.";
  } else {
    const { data, error } = await supabase.rpc("simular_planilla_pensionaria_demo", {
      p_periodo: `${periodo}-01`,
    });
    if (error) {
      advertencia =
        "No se pudo calcular el periodo. Revisa que todos tengan ONP/AFP, " +
        "las tasas estén aprobadas y no existan ingresos a mitad de mes.";
    } else {
      filas = (data ?? []) as Calculo[];
    }
  }

  const totalBruto = filas.reduce((s, f) => s + Number(f.remuneracion_bruta), 0);
  const totalDescuentos = filas.reduce((s, f) => s + Number(f.descuento_total), 0);
  const totalNeto = filas.reduce((s, f) => s + Number(f.neto_estimado), 0);

  return (
    <main className="min-h-screen bg-slate-100 p-5 text-slate-900">
      <div className="mx-auto max-w-6xl">
        <Link href="/demo/planillas" className="text-sm text-brand underline">
          Volver a planillas
        </Link>
        <h1 className="mt-5 text-3xl font-bold">Simulación consolidada ONP / AFP</h1>
        <p className="mt-2 text-slate-600">
          Calcula el equipo actual sin guardar, modificar ni reemplazar las planillas históricas.
        </p>

        <form method="get" className="mt-6 flex flex-wrap items-end gap-3 rounded-xl bg-surface p-5 shadow-sm">
          <label className="flex flex-col gap-2 text-sm font-medium">
            Periodo
            <input type="month" name="periodo" required defaultValue={formatoCorrecto ? periodo : "2026-11"}
              className="rounded-lg border border-slate-300 bg-surface p-3" />
          </label>
          <button type="submit"
            className="rounded-lg bg-brand px-5 py-3 font-semibold text-white hover:bg-brand-strong">
            Actualizar simulación
          </button>
        </form>

        {advertencia ? (
          <p role="alert" className="mt-6 rounded-xl bg-amber-50 p-5 text-amber-900">
            {advertencia}
          </p>
        ) : (
          <>
            <div className="mt-6 grid gap-4 sm:grid-cols-4">
              {([
                ["Trabajadores", String(filas.length)],
                ["Remuneración bruta", dinero.format(totalBruto)],
                ["Descuentos pensionarios", dinero.format(totalDescuentos)],
                ["Neto estimado", dinero.format(totalNeto)],
              ] as [string, string][]).map(([titulo, valor]) => (
                <div key={titulo} className="rounded-xl bg-surface p-5 shadow-sm">
                  <p className="text-sm text-slate-500">{titulo}</p>
                  <p className="mt-2 text-xl font-bold">{valor}</p>
                </div>
              ))}
            </div>

            <div className="mt-6 overflow-x-auto rounded-xl bg-surface shadow-sm">
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th scope="col" className="p-4">Trabajador</th>
                    <th scope="col" className="p-4">Régimen</th>
                    <th scope="col" className="p-4 text-right">Bruto</th>
                    <th scope="col" className="p-4 text-right">Aporte</th>
                    <th scope="col" className="p-4 text-right">Seguro</th>
                    <th scope="col" className="p-4 text-right">Comisión sueldo</th>
                    <th scope="col" className="p-4 text-right">Descuento</th>
                    <th scope="col" className="p-4 text-right">Neto</th>
                  </tr>
                </thead>
                <tbody>
                  {filas.map((f) => (
                    <tr key={f.id_trabajador} className="border-t border-slate-100">
                      <td className="p-4 font-semibold">{f.nombres} {f.apellidos}</td>
                      <td className="p-4">
                        {etiquetaRegimen(f)}
                        {f.comision_anual_saldo_pct != null && (
                          <p className="mt-1 text-xs text-slate-500">
                            Saldo: {Number(f.comision_anual_saldo_pct)} % anual
                          </p>
                        )}
                      </td>
                      <td className="p-4 text-right">{dinero.format(Number(f.remuneracion_bruta))}</td>
                      <td className="p-4 text-right">{dinero.format(Number(f.aporte_fondo))}</td>
                      <td className="p-4 text-right">{dinero.format(Number(f.prima_seguro))}</td>
                      <td className="p-4 text-right">{dinero.format(Number(f.comision_sueldo))}</td>
                      <td className="p-4 text-right font-semibold">{dinero.format(Number(f.descuento_total))}</td>
                      <td className="p-4 text-right font-semibold">{dinero.format(Number(f.neto_estimado))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-4 text-sm text-slate-600">
              Vista orientativa. Solo descuenta aportes pensionarios.
              No considera Impuesto a la Renta, prorrateos ni otros conceptos laborales.
              El cálculo refleja los datos actuales de cada trabajador, no el historial archivado.
            </p>
          </>
        )}
      </div>
    </main>
  );
}

export default function ResumenPensionesPage(props: Props) {
  return (
    <Suspense fallback={<main className="p-8">Calculando resumen pensionario...</main>}>
      <Contenido {...props} />
    </Suspense>
  );
}
