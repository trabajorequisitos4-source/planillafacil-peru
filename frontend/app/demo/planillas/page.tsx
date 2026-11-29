
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";

import { createClient } from "../../../lib/supabase/server";
import { generarPlanilla } from "./actions";

type Props = {
  searchParams: Promise<{ estado?: string }>;
};

function mostrarPeriodo(periodo: string) {
  const [anio, mes] = periodo.slice(0, 7).split("-");

  const fecha = new Date(
    Date.UTC(Number(anio), Number(mes) - 1, 1)
  );

  return new Intl.DateTimeFormat("es-PE", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(fecha);
}

const moneda = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
});

async function PlanillasContent({ searchParams }: Props) {
  // Evitar errores de prerenderizado de Next.js 16
  await connection();

  const { estado } = await searchParams;
  const supabase = await createClient();

  // 1. Verificar identidad
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  // 2. Buscar entorno de demostración
  const { data: demo, error: demoError } = await supabase
    .from("entornos_demo")
    .select("id_demo")
    .eq("id_usuario", user.id)
    .maybeSingle();

  if (demoError) {
    throw new Error(
      "No se pudo consultar tu entorno de demostración."
    );
  }

  // 3. Verificar vigencia de la prueba
  const { data: permitido, error: permisoError } =
    await supabase.rpc("puede_usar_demo");

  if (permisoError) {
    throw new Error(
      "No se pudo verificar tu prueba gratuita."
    );
  }

  const pruebaActiva = Boolean(demo && permitido === true);

  // 4. Obtener planillas existentes
  const { data: planillas, error: planillasError } = demo
    ? await supabase
        .from("demo_planillas")
        .select(
          "id_planilla, periodo, estado, fecha_creacion"
        )
        .eq("id_demo", demo.id_demo)
        .order("periodo", { ascending: false })
    : { data: [], error: null };

  if (planillasError) {
    throw new Error(
      "No se pudo consultar el historial de planillas."
    );
  }

  const listaPlanillas = planillas ?? [];

  const idsPlanillas = listaPlanillas.map(
    (planilla) => planilla.id_planilla
  );

  // 5. Obtener detalles de planillas
  const { data: detalles, error: detallesError } =
    idsPlanillas.length > 0
      ? await supabase
          .from("demo_planilla_detalle")
          .select(
            "id_planilla, id_trabajador, remuneracion_bruta"
          )
          .in("id_planilla", idsPlanillas)
      : { data: [], error: null };

  if (detallesError) {
    throw new Error(
      "No se pudo consultar el detalle de las planillas."
    );
  }

  const listaDetalles = detalles ?? [];

  // 6. Obtener nombres de trabajadores
  const idsTrabajadores = [
    ...new Set(
      listaDetalles.map(
        (detalle) => detalle.id_trabajador
      )
    ),
  ];

  const { data: trabajadores, error: trabajadoresError } =
    idsTrabajadores.length > 0
      ? await supabase
          .from("demo_trabajadores")
          .select("id_trabajador, nombres, apellidos")
          .in("id_trabajador", idsTrabajadores)
      : { data: [], error: null };

  if (trabajadoresError) {
    throw new Error(
      "No se pudieron consultar los trabajadores."
    );
  }

  const nombresPorId = new Map(
    (trabajadores ?? []).map((trabajador) => [
      trabajador.id_trabajador,
      `${trabajador.nombres} ${trabajador.apellidos}`,
    ])
  );

  // 7. Preparar resumen de planillas
  const resumen = listaPlanillas.map((planilla) => {
    const items = listaDetalles.filter(
      (detalle) =>
        detalle.id_planilla === planilla.id_planilla
    );

    const total = items.reduce(
      (suma, detalle) =>
        suma + Number(detalle.remuneracion_bruta),
      0
    );

    return {
      ...planilla,
      items,
      cantidad: items.length,
      total,
    };
  });

  const mensajes: Record<string, string> = {
    generada:
      "Simulación generada o recuperada correctamente.",
    periodo_invalido:
      "Selecciona un periodo mensual válido.",
    error_generar:
      "No se pudo generar la simulación. Revisa los trabajadores y la vigencia de tu prueba.",
  };

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-8 text-slate-900">
      <div className="mx-auto max-w-6xl space-y-7">

        {/* CABECERA */}
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-blue-700">
              PLANILLAFÁCIL PERÚ · DEMOSTRACIÓN
            </p>

            <h1 className="mt-2 text-3xl font-bold">
              Simulador de planillas
            </h1>

            <p className="mt-2 text-slate-600">
              Calcula remuneraciones brutas ficticias
              y consulta el historial de simulaciones.
            </p>
          </div>

          <Link
            href="/dashboard"
            className="rounded-xl border border-slate-300 bg-white px-5 py-3 font-medium hover:bg-slate-50"
          >
            Volver al dashboard
          </Link>
        </header>

        {/* INDICADORES */}
        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl bg-white p-6 shadow-sm">
            <p className="text-sm text-slate-500">
              Simulaciones guardadas
            </p>

            <p className="mt-2 text-4xl font-bold">
              {resumen.length}
            </p>
          </div>

          <div className="rounded-2xl bg-white p-6 shadow-sm">
            <p className="text-sm text-slate-500">
              Último periodo
            </p>

            <p className="mt-2 text-lg font-bold capitalize">
              {resumen.length > 0
                ? mostrarPeriodo(resumen[0].periodo)
                : "Ninguno"}
            </p>
          </div>

          <div className="rounded-2xl bg-white p-6 shadow-sm">
            <p className="text-sm text-slate-500">
              Estado de prueba
            </p>

            <p
              className={`mt-2 text-xl font-bold ${
                pruebaActiva
                  ? "text-green-700"
                  : "text-amber-700"
              }`}
            >
              {pruebaActiva ? "ACTIVA" : "NO ACTIVA"}
            </p>
          </div>
        </div>

        {/* MENSAJES */}
        {estado && mensajes[estado] && (
          <div
            role="status"
            className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-blue-900"
          >
            {mensajes[estado]}
          </div>
        )}

        {/* GENERAR PLANILLA */}
        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <h2 className="text-xl font-bold">
            Nueva simulación mensual
          </h2>

          <p className="mt-2 text-sm text-slate-600">
            Utilizaremos los sueldos registrados en
            tu entorno de demostración.
          </p>

          {pruebaActiva ? (
            <form
              action={generarPlanilla}
              className="mt-6 flex flex-wrap items-end gap-4"
            >
              <label className="flex flex-col gap-2 text-sm font-medium">
                Selecciona el periodo

                <input
                  type="month"
                  name="periodo"
                  required
                  className="rounded-xl border border-slate-300 bg-white px-4 py-3"
                />
              </label>

              <button
                type="submit"
                className="rounded-xl bg-blue-700 px-6 py-3 font-semibold text-white hover:bg-blue-800"
              >
                Generar simulación
              </button>
            </form>
          ) : (
            <p className="mt-5 rounded-xl bg-amber-50 p-4 text-amber-900">
              Necesitas una prueba gratuita vigente
              para generar nuevas simulaciones.
            </p>
          )}

          <Link
            href="/demo/trabajadores"
            className="mt-5 inline-block text-sm font-semibold text-blue-700 underline"
          >
            Gestionar trabajadores ficticios
          </Link>

          <p className="mt-4 text-xs text-slate-500">
            Esta simulación no incluye AFP, ONP,
            beneficios sociales ni días trabajados.
            No constituye una planilla laboral oficial.
          </p>
        </section>

        {/* HISTORIAL */}
        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <h2 className="text-xl font-bold">
            Historial de simulaciones
          </h2>

          {resumen.length === 0 ? (
            <p className="mt-6 rounded-xl bg-slate-50 p-6 text-center text-slate-500">
              Todavía no has generado ninguna simulación.
            </p>
          ) : (
            <div className="mt-6 space-y-5">
              {resumen.map((planilla) => (
                <article
                  key={planilla.id_planilla}
                  className="overflow-hidden rounded-xl border border-slate-200"
                >
                  <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-50 p-5">
                    <div>
                      <h3 className="text-lg font-bold capitalize">
                        {mostrarPeriodo(planilla.periodo)}
                      </h3>

                      <p className="mt-1 text-sm text-slate-500">
                        {planilla.cantidad} trabajador(es)
                        · Simulación
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="text-sm text-slate-500">
                        Total bruto simulado
                      </p>

                      <p className="text-2xl font-bold text-blue-800">
                        {moneda.format(planilla.total)}
                      </p>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-white text-slate-500">
                        <tr>
                          <th className="p-4">
                            Trabajador
                          </th>

                          <th className="p-4 text-right">
                            Remuneración bruta
                          </th>
                        </tr>
                      </thead>

                      <tbody>
                        {planilla.items.map((detalle) => (
                          <tr
                            key={detalle.id_trabajador}
                            className="border-t border-slate-100"
                          >
                            <td className="p-4">
                              {nombresPorId.get(
                                detalle.id_trabajador
                              ) ??
                                "Trabajador no disponible"}
                            </td>

                            <td className="p-4 text-right font-semibold">
                              {moneda.format(
                                Number(
                                  detalle.remuneracion_bruta
                                )
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

// PÁGINA PRINCIPAL
// Suspense permite renderizar contenido dinámico
// sin provocar errores de prerenderizado.
export default function DemoPlanillasPage(props: Props) {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-slate-100 p-8">
          Cargando simulador de PlanillaFácil Perú...
        </main>
      }
    >
      <PlanillasContent {...props} />
    </Suspense>
  );
}
