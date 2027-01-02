
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";

import { createClient } from "../../../lib/supabase/server";
import { registrarTrabajador } from "./actions";
import PensionForm from "./pension-form";
import GuardarBoton from "./guardar-boton";
import { FECHA_MIN_DEMO, hoyLima, fechaIngresoValida, claveDemo } from "../../../lib/mype/registro-demo";

type Props = {
  searchParams: Promise<{ estado?: string }>;
};

const dinero = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
});

async function TrabajadoresContent({
  searchParams,
}: Props) {
  // Renderizar durante la petición en Next.js 16
  await connection();

  const supabase = await createClient();
  const { estado } = await searchParams;

  // 1. Verificar autenticación
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  // 2. Buscar entorno demo
  const { data: demo, error: demoError } =
    await supabase
      .from("entornos_demo")
      .select("id_demo, fecha_vencimiento")
      .eq("id_usuario", user.id)
      .maybeSingle();

  if (demoError) {
    throw new Error(
      "No se pudo consultar tu prueba gratuita."
    );
  }

  // 3. Comprobar vigencia
  const { data: permitido, error: permisoError } =
    await supabase.rpc("puede_usar_demo");

  if (permisoError) {
    throw new Error(
      "No se pudo verificar la vigencia de la prueba."
    );
  }

  const pruebaActiva = Boolean(
    demo && permitido === true
  );

  // 4. Consultar trabajadores con información pensionaria
  const { data: trabajadores, error: listaError } =
    demo
      ? await supabase
          .from("demo_trabajadores")
          .select(`
            id_trabajador,
            nombres,
            apellidos,
            cargo,
            sueldo,
            fecha_ingreso,
            sistema_pension,
            afp,
            tipo_comision
          `)
          .eq("id_demo", demo.id_demo)
          .order("fecha_creacion", {
            ascending: false,
          })
      : { data: [], error: null };

  if (listaError) {
    throw new Error(
      "No se pudieron consultar los trabajadores."
    );
  }

  const lista = trabajadores ?? [];
  const hoy=hoyLima();
  const conteos=new Map<string,number>();
  for(const t of lista){const k=claveDemo(t);conteos.set(k,(conteos.get(k)??0)+1);}

  const porRevisar = (t: (typeof lista)[number]) =>
    !fechaIngresoValida(t.fecha_ingreso, hoy) || (conteos.get(claveDemo(t)) ?? 0) > 1;
  const correctos = lista.filter(t => !porRevisar(t));
  const observados = lista.filter(porRevisar);

  // 5. Mensajes
  const mensajes: Record<string, string> = {
    guardado:
      "Trabajador ficticio registrado correctamente.",

    datos_invalidos:
      "Revisa los datos: nombres, cargo y sueldo mayor que cero.",
    fecha_invalida: "Fecha de ingreso inválida. Elige una fecha desde 01/01/1950 hasta hoy.",
    duplicado: "Este trabajador ya está registrado con los mismos datos. No se creó otro registro.",

    sin_demo:
      "Primero debes activar tu prueba gratuita.",

    demo_vencida:
      "Tu prueba gratuita no está vigente.",

    error_guardar:
      "No se pudo guardar el trabajador.",

    pension_guardada:
      "Sistema pensionario guardado correctamente.",

    pension_invalida:
      "Selecciona una opción pensionaria válida.",

    error_pension:
      "No se pudo guardar la pensión. Comprueba tu prueba gratuita.",
  };

  const tablaDe = (filas: typeof lista) => (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-sm">

                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="p-4">Trabajador</th>
                    <th className="p-4">Cargo</th>
                    <th className="p-4">Sueldo</th>
                    <th className="p-4">Ingreso</th>
                    <th className="p-4">
                      Sistema pensionario
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {filas.map((trabajador) => (
                    <tr
                      key={trabajador.id_trabajador}
                      className="border-t border-slate-100 align-top"
                    >
                      <td className="p-4 font-medium">
                        {trabajador.nombres}{" "}
                        {trabajador.apellidos}
                        {(conteos.get(claveDemo(trabajador))??0)>1&&<span className="mt-1 block text-xs font-semibold text-amber-800">Posible duplicado</span>}
                      </td>

                      <td className="p-4">
                        {trabajador.cargo}
                      </td>

                      <td className="p-4">
                        {dinero.format(
                          Number(trabajador.sueldo)
                        )}
                      </td>

                      <td className="p-4">
                        {trabajador.fecha_ingreso
                          .split("-")
                          .reverse()
                          .join("/")}
                        {!fechaIngresoValida(trabajador.fecha_ingreso,hoy)&&<span className="mt-1 block text-xs font-semibold text-red-700">Fecha inválida</span>}
                      </td>

                      <td className="p-4">
                        {pruebaActiva ? (
                          <details className="rounded-xl border border-slate-200 bg-surface">
                            <summary className="cursor-pointer p-3 font-semibold text-brand hover:bg-indigo-50">
                              {trabajador.sistema_pension === "SIN_ASIGNAR" ?
                                "Elegir ONP o AFP" :
                                `Pensión: ${trabajador.sistema_pension} · Cambiar`}
                            </summary>
                            <div className="border-t border-slate-100 p-3">
                              <PensionForm
                                idTrabajador={trabajador.id_trabajador}
                                sistemaActual={trabajador.sistema_pension}
                                afpActual={trabajador.afp}
                                comisionActual={trabajador.tipo_comision}
                              />
                            </div>
                          </details>
                        ) : (
                          <div className="rounded-lg bg-slate-100 p-3">
                            <p className="font-medium">
                              {trabajador.sistema_pension ===
                              "SIN_ASIGNAR"
                                ? "Sin asignar"
                                : trabajador.sistema_pension}
                            </p>

                            {trabajador.afp && (
                              <p className="mt-1 text-xs text-slate-600">
                                {trabajador.afp}
                                {trabajador.tipo_comision
                                  ? ` · ${trabajador.tipo_comision}`
                                  : ""}
                              </p>
                            )}

                            <p className="mt-2 text-xs text-amber-700">
                              Solo lectura
                            </p>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
  );

  return (
    <main className="min-h-screen bg-canvas px-4 py-8 text-slate-900">
      <div className="mx-auto max-w-6xl space-y-7">

        {/* CABECERA */}
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-brand">
              PLANILLAFÁCIL PERÚ · DEMOSTRACIÓN
            </p>

            <h1 className="mt-2 text-3xl font-bold">
              Mi personal
            </h1>

            <p className="mt-2 text-slate-600">
              Agrega una persona, comprueba su sueldo y elige su sistema de pensiones.
              Puedes hacerlo paso a paso.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/demo/planillas"
              className="rounded-xl bg-brand px-5 py-3 font-medium text-white hover:bg-brand-strong"
            >
              Ir a planillas
            </Link>

            <Link
              href="/dashboard"
              className="rounded-xl border border-slate-300 bg-surface px-5 py-3 font-medium hover:bg-slate-50"
            >
              Volver al inicio
            </Link>
          </div>
        </header>

        <Link href="/ayuda" className="inline-block text-sm font-semibold text-brand underline">
          ¿Qué es ONP o AFP? Consultar ayuda
        </Link>

        {/* INDICADORES */}
        <div className="grid gap-4 md:grid-cols-3">

          <div className="rounded-2xl bg-surface p-6 shadow-sm">
            <p className="text-sm text-slate-500">
              Trabajadores registrados
            </p>

            <p className="mt-2 text-4xl font-bold">
              {lista.length}
            </p>
          </div>

          <div className="rounded-2xl bg-surface p-6 shadow-sm">
            <p className="text-sm text-slate-500">
              Afiliados a ONP
            </p>

            <p className="mt-2 text-4xl font-bold">
              {lista.filter(
                (t) => t.sistema_pension === "ONP"
              ).length}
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
        {estado && mensajes[estado] && !pruebaActiva && (
          <div
            role="status"
            className="rounded-xl border border-indigo-200 bg-indigo-50 p-4 text-indigo-900"
          >
            {mensajes[estado]}
          </div>
        )}

        {/* PRUEBA VENCIDA */}
        {!pruebaActiva && (
          <div
            role="status"
            className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-amber-900"
          >
            Tu demostración de 14 días no está activa (solo lectura).
            Puedes consultar tus trabajadores ficticios,
            pero no registrar nuevos ni cambiar
            su información pensionaria.

            {!demo && (
              <Link
                href="/dashboard"
                className="mt-3 block font-bold underline"
              >
                Activar demostración
              </Link>
            )}
          </div>
        )}

        <section className="rounded-2xl border border-indigo-200 bg-indigo-50 p-4">
          <p className="text-sm font-semibold text-indigo-950">
            Paso 1: registra al trabajador. Paso 2: elige ONP o AFP.
          </p>
          <p className="mt-1 text-sm text-indigo-900">
            Si no sabes cuál corresponde, consulta la afiliación antes de elegir.
            La información es ficticia y no genera pagos.
          </p>
        </section>

        {/* REGISTRAR TRABAJADOR */}
        {pruebaActiva && (
          <section id="registro" className="scroll-mt-4 rounded-2xl bg-surface p-6 shadow-sm">
            <h2 className="text-xl font-bold">
              Registrar trabajador ficticio
            </h2>

            <p className="mt-2 text-sm text-slate-600">
              Completa los datos del trabajador.
              Su sistema pensionario podrá configurarse
              después del registro.
            </p>

            {estado && mensajes[estado] && <div role={["guardado","pension_guardada"].includes(estado)?"status":"alert"} className={`mt-4 rounded-xl border p-4 ${["guardado","pension_guardada"].includes(estado)?"border-green-200 bg-green-50 text-green-800":"border-amber-200 bg-amber-50 text-amber-900"}`}>{mensajes[estado]}</div>}
            <form
              action={registrarTrabajador}
              className="mt-6 grid gap-5 md:grid-cols-2"
            >
              <label className="block text-sm font-medium">
                Nombres

                <input
                  name="nombres"
                  required
                  minLength={2}
                  maxLength={100}
                  placeholder="Ej. Carlos"
                  className="mt-2 w-full rounded-xl border border-slate-300 p-3"
                />
              </label>

              <label className="block text-sm font-medium">
                Apellidos

                <input
                  name="apellidos"
                  required
                  minLength={2}
                  maxLength={100}
                  placeholder="Ej. Ramírez"
                  className="mt-2 w-full rounded-xl border border-slate-300 p-3"
                />
              </label>

              <label className="block text-sm font-medium">
                Cargo

                <input
                  name="cargo"
                  required
                  minLength={2}
                  maxLength={100}
                  placeholder="Ej. Asistente administrativo"
                  className="mt-2 w-full rounded-xl border border-slate-300 p-3"
                />
              </label>

              <label className="block text-sm font-medium">
                Sueldo mensual (S/)

                <input
                  name="sueldo"
                  type="number"
                  required
                  min="0.01"
                  max="1000000"
                  step="0.01"
                  placeholder="1500.00"
                  className="mt-2 w-full rounded-xl border border-slate-300 p-3"
                />
              </label>

              <label className="block text-sm font-medium">
                Fecha de ingreso

                <input
                  name="fecha_ingreso"
                  type="date"
                  min={FECHA_MIN_DEMO}
                  max={hoy}
                  required
                  className="mt-2 w-full rounded-xl border border-slate-300 p-3"
                />
              </label>

              <div className="flex items-end">
                <GuardarBoton/>
              </div>
            </form>

            <p className="mt-4 text-xs text-slate-500">
              Utiliza únicamente datos ficticios.
              Este entorno no genera planillas oficiales.
            </p>
          </section>
        )}

        {/* LISTADO DE TRABAJADORES */}
        <section className="overflow-hidden rounded-2xl bg-surface shadow-sm">
          <div className="border-b border-slate-200 p-6">
            <h2 className="text-xl font-bold">
              Trabajadores de demostración
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              Consulta los trabajadores y configura
              su sistema de pensiones.
            </p>
          </div>

          {lista.length === 0 ? (
            <p className="p-8 text-center text-slate-500">
              Todavía no tienes trabajadores registrados.
            </p>
          ) : (
            <>
              {tablaDe(correctos)}
              {observados.length > 0 && (
                <details className="m-4 rounded-xl border border-line">
                  <summary className="cursor-pointer rounded-xl bg-amber-50 p-3 font-semibold text-amber-900">
                    Fichas por revisar ({observados.length}): fechas inválidas o datos repetidos
                  </summary>
                  {tablaDe(observados)}
                </details>
              )}
            </>
          )}
        </section>
      </div>
    </main>
  );
}

// PÁGINA PRINCIPAL
export default function DemoTrabajadoresPage(props: Props) {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-canvas p-8">
          <p className="text-slate-600">
            Cargando trabajadores de demostración...
          </p>
        </main>
      }
    >
      <TrabajadoresContent {...props} />
    </Suspense>
  );
}
