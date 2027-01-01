import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "../../../lib/supabase/server";

type Props = { searchParams: Promise<{ periodo?: string }> };

type Estimacion = {
  id_trabajador: string;
  nombres: string;
  apellidos: string;
  fecha_ingreso: string;
  periodo: string;
  dias_calendario_en_mes: number;
  dias_base_30: number;
  sueldo_mensual: number | string;
  remuneracion_referencial: number | string;
  es_ingreso_parcial: boolean;
};

const soles = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
});

async function Contenido({ searchParams }: Props) {
  await connection();
  const { periodo: periodoParam } = await searchParams;
  const periodo = periodoParam ?? "2026-11";
  const periodoValido = /^\d{4}-(0[1-9]|1[0-2])$/.test(periodo);

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");

  const { data: activo, error: demoError } = await supabase.rpc("puede_usar_demo");
  if (demoError) throw new Error("No se pudo validar el acceso a la prueba.");

  let datos: Estimacion[] = [];
  let advertencia = "";
  if (activo !== true) {
    advertencia = "Necesitas una demostración activa para consultar esta estimación.";
  } else if (!periodoValido) {
    advertencia = "Selecciona un mes válido.";
  } else {
    const { data, error } = await supabase.rpc("estimar_ingreso_parcial_demo", {
      p_periodo: `${periodo}-01`,
    });
    if (error) {
      advertencia = "No se pudo calcular el ingreso proporcional. Comprueba el periodo.";
    } else {
      datos = (data ?? []) as Estimacion[];
    }
  }

  const brutoMensual = datos.reduce((a, d) => a + Number(d.sueldo_mensual), 0);
  const totalReferencial = datos.reduce(
    (a, d) => a + Number(d.remuneracion_referencial), 0
  );

  return (
    <main className="min-h-screen bg-slate-100 px-5 py-8 text-slate-900">
      <div className="mx-auto max-w-6xl">
        <Link href="/demo/planillas" className="text-brand underline">
          Volver a planillas
        </Link>
        <h1 className="mt-5 text-3xl font-bold">Ingresos durante el mes</h1>
        <p className="mt-2 max-w-3xl text-slate-600">
          Estimación ilustrativa de remuneraciones por fecha de ingreso.
          No genera planillas ni modifica registros históricos.
        </p>

        <form method="get" className="mt-6 flex flex-wrap items-end gap-3 rounded-xl bg-surface p-5 shadow-sm">
          <label className="flex flex-col gap-2 text-sm font-medium">
            Periodo
            <input type="month" name="periodo"
              defaultValue={periodoValido ? periodo : "2026-11"}
              required className="rounded-lg border border-slate-300 p-3"/>
          </label>
          <button type="submit" className="rounded-lg bg-brand px-5 py-3 font-semibold text-white">
            Actualizar estimación
          </button>
        </form>

        {advertencia ? (
          <p role="alert" className="mt-6 rounded-xl bg-amber-50 p-5 text-amber-900">
            {advertencia}
          </p>
        ) : (
          <>
            <div className="mt-6 grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl bg-surface p-5 shadow-sm">
                <p className="text-sm text-slate-500">Trabajadores elegibles</p>
                <p className="mt-2 text-2xl font-bold">{datos.length}</p>
              </div>
              <div className="rounded-xl bg-surface p-5 shadow-sm">
                <p className="text-sm text-slate-500">Suma de sueldos pactados</p>
                <p className="mt-2 text-2xl font-bold">{soles.format(brutoMensual)}</p>
              </div>
              <div className="rounded-xl bg-surface p-5 shadow-sm">
                <p className="text-sm text-slate-500">Remuneración referencial</p>
                <p className="mt-2 text-2xl font-bold">{soles.format(totalReferencial)}</p>
              </div>
            </div>

            <div className="mt-6 overflow-x-auto rounded-xl bg-surface shadow-sm">
              <table className="w-full min-w-[750px] text-left text-sm">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="p-4">Trabajador</th>
                    <th className="p-4">Ingreso</th>
                    <th className="p-4 text-right">Días calendario</th>
                    <th className="p-4 text-right">Días base 30</th>
                    <th className="p-4 text-right">Sueldo mensual</th>
                    <th className="p-4 text-right">Remuneración referencial</th>
                  </tr>
                </thead>
                <tbody>
                  {datos.map((d) => (
                    <tr key={d.id_trabajador} className="border-t border-slate-100">
                      <td className="p-4 font-semibold">
                        {d.nombres} {d.apellidos}
                        {d.es_ingreso_parcial && (
                          <span className="ml-2 text-xs text-amber-700">Ingreso parcial</span>
                        )}
                      </td>
                      <td className="p-4">{d.fecha_ingreso}</td>
                      <td className="p-4 text-right">{d.dias_calendario_en_mes}</td>
                      <td className="p-4 text-right">{d.dias_base_30}</td>
                      <td className="p-4 text-right">{soles.format(Number(d.sueldo_mensual))}</td>
                      <td className="p-4 text-right font-semibold">
                        {soles.format(Number(d.remuneracion_referencial))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950">
          <h2 className="font-bold">Modelo preliminar, no liquidación laboral</h2>
          <p className="mt-2">
            Para jornadas completas desde el inicio del mes se muestra el sueldo mensual íntegro.
            Para ingresos posteriores se usa un valor diario referencial (sueldo / 30)
            multiplicado por los días calendario restantes, con máximo de 30.
            Aún no modela asistencias, descansos, jornada parcial, ausencias,
            subsidios, remuneraciones variables ni reglas especiales.
            La metodología deberá validarse por régimen antes de generar planillas reales.
          </p>
        </div>
      </div>
    </main>
  );
}

export default function IngresoParcialPage(props: Props) {
  return (
    <Suspense fallback={<main className="p-8">Calculando días del periodo...</main>}>
      <Contenido {...props} />
    </Suspense>
  );
}
