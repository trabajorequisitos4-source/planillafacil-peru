
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";

import { createClient } from "../../../lib/supabase/server";
import { generarPlanilla, generarPlanillaPensionada } from "./actions";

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
            "id_detalle, id_planilla, id_trabajador, remuneracion_bruta"
          )
          .in("id_planilla", idsPlanillas)
      : { data: [], error: null };

  if (detallesError) {
    throw new Error(
      "No se pudo consultar el detalle de las planillas."
    );
  }

  const listaDetalles = detalles ?? [];

  // Los snapshots solo existen para planillas creadas con el nuevo motor.
  // Las simulaciones antiguas permanecen sin modificar.
  const idsDetalles = listaDetalles.map((detalle) => detalle.id_detalle);
  const { data: snapshots, error: snapshotsError } =
    idsDetalles.length > 0
      ? await supabase.from("demo_pension_snapshots")
          .select("id_detalle, sistema_pension, descuento_total, neto_estimado")
          .in("id_detalle", idsDetalles)
      : { data: [], error: null };

  if (snapshotsError) {
    throw new Error("No se pudieron consultar los snapshots pensionarios.");
  }

  const pensionPorDetalle = new Map(
    (snapshots ?? []).map((snapshot) => [snapshot.id_detalle, snapshot])
  );

  // Sugerir un periodo con tasas aprobadas que no tenga una planilla previa.
  // El servidor valida además que TODOS los parámetros aplicables existan.
  const { data: versionesAprobadas, error: versionesError } = await supabase
    .from("parametros_laborales_versiones")
    .select("vigencia_desde")
    .eq("estado", "APROBADO");
  if (versionesError) {
    throw new Error("No se pudo consultar el estado de las tasas.");
  }

  const periodosConTasas = [...new Set(
    (versionesAprobadas ?? []).map((v) => v.vigencia_desde.slice(0, 7))
  )].sort().reverse();
  const periodosExistentes = new Set(listaPlanillas.map((p) => p.periodo.slice(0, 7)));
  const periodosSugeridos = periodosConTasas.filter((p) => !periodosExistentes.has(p));
  const hayTasasAprobadas = periodosConTasas.length > 0;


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
      pensionCompleta:
        items.length > 0 &&
        items.every((detalle) => pensionPorDetalle.has(detalle.id_detalle)),
      totalDescuentos: items.reduce((suma, detalle) =>
        suma + Number(pensionPorDetalle.get(detalle.id_detalle)?.descuento_total ?? 0), 0),
      totalNeto: items.reduce((suma, detalle) =>
        suma + Number(pensionPorDetalle.get(detalle.id_detalle)?.neto_estimado ?? 0), 0),
    };
  });

  const mensajes: Record<string, string> = {
    generada:
      "Simulación generada o recuperada correctamente.",
    pensionada_generada:
      "Planilla pensionaria generada y guardada con sus parámetros históricos.",
    error_pensionada:
      "No se pudo generar. Comprueba que todas las tasas estén aprobadas, todos los trabajadores tengan ONP/AFP, que ninguno ingresó a mitad de mes y que el periodo no tenga otra planilla.",
    periodo_invalido:
      "Selecciona un periodo mensual válido.",
    confirmar_simulacion:
      "Marca primero la confirmación: esto es una simulación educativa, no una planilla oficial.",
    error_generar:
      "No se pudo generar la simulación. Revisa los trabajadores y la vigencia de tu prueba.",
  };

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-8 text-slate-900">
      <div className="mx-auto max-w-6xl space-y-7">

        {/* CABECERA */}
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-brand">
              PLANILLAFÁCIL PERÚ · DEMOSTRACIÓN
            </p>

            <h1 className="mt-2 text-3xl font-bold">
              Mis planillas de prueba
            </h1>

            <p className="mt-2 text-slate-600">
              Consulta cuánto se ha calculado en tus simulaciones y revisa los resultados paso a paso.
            </p>
          </div>

          <Link
            href="/dashboard"
            className="rounded-xl border border-slate-300 bg-surface px-5 py-3 font-medium hover:bg-slate-50"
          >
            Volver al dashboard
          </Link>
        </header>

        <section className="rounded-2xl border border-indigo-200 bg-surface p-5 shadow-sm">
          <h2 className="text-xl font-bold">Tu planilla, sin complicaciones</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Aquí puedes consultar simulaciones mensuales de tu equipo.
            Primero revisa los trabajadores, luego consulta o crea una simulación
            y finalmente revisa su resultado. No se generan boletas oficiales.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
           <Link href="/demo/preparar-planilla"
            className="inline-block rounded-xl bg-brand px-5 py-3 text-sm font-bold text-white hover:bg-brand-strong">
            Prefiero una guía paso a paso
           </Link>
           <Link href="/demo/resumen-sueldo"
            className="inline-block rounded-xl border border-indigo-200 px-5 py-3 text-sm font-bold text-brand">
            Ver resumen sencillo
           </Link>
          </div>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link href="/demo/trabajadores"
              className="rounded-xl border border-indigo-200 px-4 py-3 text-sm font-semibold text-brand hover:bg-indigo-50">
              1. Revisar personal
            </Link>
            <a href="#simulacion"
              className="rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-white hover:bg-brand-strong">
              2. Preparar simulación
            </a>
            <a href="#historial"
              className="rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50">
              3. Ver resultados
            </a>
          </div>
        </section>

        <details className="rounded-2xl border border-slate-200 bg-surface shadow-sm">
          <summary className="cursor-pointer p-5 font-semibold text-slate-900 hover:bg-slate-50">
            Más herramientas de planillas
            <span className="ml-2 text-sm font-normal text-slate-500">Opcional · nivel avanzado</span>
          </summary>
          <div className="space-y-4 border-t border-slate-100 p-4">

        <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-5">
          <h2 className="font-semibold text-indigo-950">
            Compara los descuentos del equipo completo
          </h2>
          <p className="mt-1 text-sm text-indigo-900">
            Simula todos los trabajadores con ONP/AFP sin modificar la planilla histórica.
          </p>
          <Link href="/demo/resumen-pensiones"
            className="mt-3 inline-block rounded-lg bg-brand px-4 py-2 font-semibold text-white hover:bg-brand-strong">
            Ver resumen pensionario del equipo
          </Link>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50 p-5">
          <h2 className="font-semibold text-amber-950">Ingresos durante el mes</h2>
          <p className="mt-1 text-sm text-amber-900">
            Revisa una estimación de días y remuneración proporcional para
            trabajadores que ingresaron durante el periodo, sin cambiar planillas.
          </p>
          <Link href="/demo/ingresos-parciales"
            className="mt-3 inline-block rounded-lg border border-amber-300 bg-surface px-4 py-2 font-semibold text-amber-950 hover:bg-amber-100">
            Ver cálculo de ingreso parcial
          </Link>
        </div>

        <div className="rounded-xl border border-slate-300 bg-surface p-5">
          <h2 className="font-semibold text-slate-900">
            Asistencias e incidencias del personal
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Anota asistencias, tardanzas, inasistencias y permisos de prueba.
            El registro es informativo y no modifica la planilla ni sus descuentos.
          </p>
          <Link href="/demo/asistencias"
            className="mt-3 inline-block rounded-lg bg-ink px-4 py-2 font-semibold text-surface hover:bg-ink">
            Registrar incidencias
          </Link>
        </div>

        <div className="rounded-xl border border-sky-200 bg-sky-50 p-5">
          <h2 className="font-semibold text-sky-950">
            Horarios semanales y resumen de asistencias
          </h2>
          <p className="mt-1 text-sm text-sky-900">
            Consulta el horario del equipo, sus registros mensuales y los días sin
            información. Los registros no modifican sueldos ni planillas.
          </p>
          <Link href="/demo/jornadas"
            className="mt-3 inline-block rounded-lg bg-sky-700 px-4 py-2 font-semibold text-white hover:bg-sky-800">
            Ver horarios y cobertura
          </Link>
        </div>

        <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-5">
          <h2 className="font-semibold text-indigo-950">
            Laboratorio de conceptos y escenarios de planilla
          </h2>
          <p className="mt-1 text-sm text-indigo-900">
            Prueba ingresos o reducciones hipotéticas, con desglose ONP/AFP.
            No altera remuneraciones, tributos ni planillas históricas.
          </p>
          <Link href="/demo/escenarios-planilla"
            className="mt-3 inline-block rounded-lg bg-brand px-4 py-2 font-semibold text-white">
            Simular conceptos y ajustes
          </Link>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50 p-5">
          <h2 className="font-semibold text-amber-950">
            Matriz de conceptos laborales y bases de cálculo
          </h2>
          <p className="mt-1 text-sm text-amber-900">
            Comprueba la vigencia y el estado de validación de ONP/AFP,
            EsSalud, quinta categoría, CTS y gratificaciones para cada concepto.
            Las clasificaciones no verificadas no se usan en pagos.
          </p>
          <Link href="/demo/conceptos-laborales"
            className="mt-3 inline-block rounded-lg bg-amber-800 px-4 py-2 font-semibold text-white hover:bg-amber-900">
            Revisar reglas laborales
          </Link>
        </div>

        <div className="rounded-xl border border-rose-200 bg-rose-50 p-5">
          <h2 className="font-semibold text-rose-950">
            Diagnóstico previo al cálculo de planillas
          </h2>
          <p className="mt-1 text-sm text-rose-900">
            Verifica trabajadores, tasas ONP/AFP, conceptos pendientes
            de validación legal y ajustes hipotéticos antes de emitir pagos.
          </p>
          <Link href="/demo/diagnostico-planilla"
            className="mt-3 inline-block rounded-lg bg-rose-700 px-4 py-2 font-semibold text-white hover:bg-rose-800">
            Diagnosticar periodo
          </Link>
        </div>

        <div className="rounded-xl border border-sky-200 bg-sky-50 p-5">
          <h2 className="font-semibold text-sky-950">
            Nuevo: control integral de calidad de planillas
          </h2>
          <p className="mt-1 text-sm text-sky-900">
            Diez controles mensuales de trabajadores, ONP/AFP, asistencia,
            incidencias y preparación legal. Exporta un CSV y guarda
            capturas históricas sin alterar las planillas existentes.
          </p>
          <Link href="/demo/control-calidad"
            className="mt-3 inline-block rounded-lg bg-sky-700 px-4 py-2 font-semibold text-white">
            Revisar los 10 controles
          </Link>
        </div>

        <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-5">
          <h2 className="font-semibold text-indigo-950">
            Nuevo laboratorio de los diez conceptos laborales
          </h2>
          <p className="mt-1 text-sm text-indigo-900">
            Referencias oficiales de 2026, regímenes explícitos y simulación
            separada de EsSalud, quinta, familia, horas extra, CTS,
            gratificaciones, vacaciones y casos bloqueados.
            No genera planillas oficiales.
          </p>
          <Link href="/demo/motor-laboral"
            className="mt-3 inline-block rounded-lg bg-brand px-4 py-2 font-semibold text-white">
            Abrir motor laboral educativo
          </Link>
        </div>

          </div>
        </details>

        <Link href="/ayuda" className="inline-block text-sm font-semibold text-brand underline">
          No entiendo estos términos. Ver explicaciones sencillas
        </Link>

        {/* INDICADORES */}
        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl bg-surface p-6 shadow-sm">
            <p className="text-sm text-slate-500">
              Simulaciones guardadas
            </p>

            <p className="mt-2 text-4xl font-bold">
              {resumen.length}
            </p>
          </div>

          <div className="rounded-2xl bg-surface p-6 shadow-sm">
            <p className="text-sm text-slate-500">
              Último periodo
            </p>

            <p className="mt-2 text-lg font-bold capitalize">
              {resumen.length > 0
                ? mostrarPeriodo(resumen[0].periodo)
                : "Ninguno"}
            </p>
          </div>

          <div className="rounded-2xl bg-surface p-6 shadow-sm">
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
            className="rounded-xl border border-indigo-200 bg-indigo-50 p-4 text-indigo-900"
          >
            {mensajes[estado]}
          </div>
        )}

        {/* GENERAR PLANILLA */}
        <section id="simulacion" className="scroll-mt-6 rounded-2xl bg-surface p-6 shadow-sm">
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
                  className="rounded-xl border border-slate-300 bg-surface px-4 py-3"
                />
              </label>

              <label className="w-full flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-950">
                <input type="checkbox" name="confirmacion" value="SI" required
                  className="mt-1 h-4 w-4"/>
                Entiendo que es una simulación básica que no calcula
                descuentos ni autoriza pagar sueldos.
              </label>
              <button type="submit"
                className="rounded-xl bg-brand px-6 py-3 font-semibold text-white hover:bg-brand-strong">
                Guardar simulación básica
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
            className="mt-5 inline-block text-sm font-semibold text-brand underline"
          >
            Gestionar trabajadores ficticios
          </Link>

          <p className="mt-4 text-xs text-slate-500">
            Esta simulación básica no incluye AFP, ONP,
            beneficios sociales ni días trabajados.
            No constituye una planilla laboral oficial.
          </p>
        </section>

        <details className="rounded-2xl border border-indigo-200 bg-surface shadow-sm">
         <summary className="cursor-pointer p-5 text-lg font-bold text-indigo-900 hover:bg-indigo-50">
           Opcional: simular descuentos ONP / AFP
         </summary>
        <section className="border-t border-indigo-100 p-5">
          <h2 className="text-xl font-bold">
            Planilla con descuentos ONP / AFP
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            La nueva modalidad guarda los descuentos y las versiones de tasas
            utilizadas. No puede reemplazar ni recalcular un mes ya generado.
          </p>
          {!hayTasasAprobadas ? (
            <p className="mt-4 rounded-lg bg-amber-50 p-4 text-sm text-amber-900">
              Las tasas están pendientes de aprobación administrativa.
              No es posible emitir esta simulación todavía.
            </p>
          ) : !pruebaActiva ? (
            <p className="mt-4 rounded-lg bg-amber-50 p-4">
              Se requiere una demostración activa.
            </p>
          ) : periodosSugeridos.length === 0 ? (
            <p className="mt-4 rounded-lg bg-amber-50 p-4 text-sm text-amber-900">
              Los meses con tasas aprobadas ya tienen una planilla guardada
              en este entorno. Por seguridad, no podemos sobrescribirlas.
              Para generar otro mes, necesitamos tasas aprobadas para ese
              periodo. Puedes consultar el cálculo individual sin modificar el historial.
            </p>
          ) : (
            <>
              <form action={generarPlanillaPensionada}
                className="mt-5 flex flex-wrap items-end gap-4">
                <label className="flex flex-col gap-2 text-sm font-medium">
                  Mes a simular
                  <input type="month" name="periodo" required
                    defaultValue={periodosSugeridos[0]}
                    className="rounded-lg border p-3"/>
                </label>
                <label className="flex w-full items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-950">
                  <input type="checkbox" name="confirmacion" value="SI" required
                    className="mt-1 h-4 w-4"/>
                  Entiendo que el cálculo ONP/AFP es referencial, sin
                  EsSalud, quinta categoría ni otros beneficios.
                </label>
                <button type="submit"
                  className="rounded-lg bg-brand px-5 py-3 font-semibold text-white">
                  Guardar simulación ONP / AFP
                </button>
              </form>
              <p className="mt-3 text-xs text-slate-600">
                Periodos sugeridos según tasas aprobadas: {periodosSugeridos.join(", ")}.
                El cálculo verificará todas las tasas necesarias.
              </p>
            </>
          )}
          <p className="mt-4 text-xs text-slate-500">
            Simulación de descuentos pensionarios, no boleta laboral oficial.
            Los ingresantes a mitad de mes requieren el módulo de prorrateo.
          </p>
        </section>
        </details>

        <div id="historial" className="scroll-mt-6" />
        {/* HISTORIAL */}
        <section className="rounded-2xl bg-surface p-6 shadow-sm">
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

                      <p className="text-2xl font-bold text-brand">
                        {moneda.format(planilla.total)}
                      </p>
                    </div>
                  </div>

                  {planilla.pensionCompleta && (
                    <div className="border-b border-slate-100 bg-indigo-50 px-5 py-4">
                      <p className="font-semibold text-indigo-900">
                        Descuentos pensionarios: {moneda.format(planilla.totalDescuentos)}
                      </p>
                      <p className="font-semibold text-indigo-900">
                        Neto estimado: {moneda.format(planilla.totalNeto)}
                      </p>
                      <p className="text-xs text-brand">
                        Resultado histórico guardado. No incluye otros descuentos.
                      </p>
                    </div>
                  )}
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-surface text-slate-500">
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
