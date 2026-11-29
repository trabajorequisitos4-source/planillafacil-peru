import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "../../../lib/supabase/server";
import { registrarIncidencia } from "./actions";

type Props = {
  searchParams: Promise<{ periodo?: string; estado?: string }>;
};

type Trabajador = {
  id_trabajador: string;
  nombres: string;
  apellidos: string;
  fecha_ingreso: string;
};

type Incidencia = {
  id_incidencia: string;
  id_trabajador: string;
  fecha: string;
  tipo: string;
  minutos_tardanza: number | null;
  observacion: string;
};

const tipos: Record<string, string> = {
  ASISTENCIA: "Asistencia registrada",
  INASISTENCIA: "Inasistencia reportada",
  TARDANZA: "Tardanza reportada",
  PERMISO: "Permiso reportado",
  DESCANSO_MEDICO: "Descanso médico reportado",
  VACACIONES: "Vacaciones reportadas",
};

async function Contenido({ searchParams }: Props) {
  await connection();
  const { periodo: mesParam, estado } = await searchParams;
  const mes = mesParam && /^\d{4}-(0[1-9]|1[0-2])$/.test(mesParam)
    ? mesParam : "2026-11";
  const [anio, numeroMes] = mes.split("-").map(Number);
  const siguienteMes = new Date(Date.UTC(anio, numeroMes, 1)).toISOString().slice(0, 10);

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");

  const { data: entorno, error: entornoError } = await supabase
    .from("entornos_demo")
    .select("id_demo")
    .eq("id_usuario", user.id)
    .maybeSingle();
  if (entornoError) throw new Error("No se pudo consultar tu entorno.");

  const { data: habilitado, error: accesoError } = await supabase.rpc("puede_usar_demo");
  if (accesoError) throw new Error("No se pudo comprobar la vigencia del demo.");

  const { data: trabajadores, error: trabajadoresError } = entorno
    ? await supabase
      .from("demo_trabajadores")
      .select("id_trabajador,nombres,apellidos,fecha_ingreso")
      .eq("id_demo", entorno.id_demo)
      .order("apellidos")
    : { data: [] as Trabajador[], error: null };
  if (trabajadoresError) throw new Error("No se pudieron leer tus trabajadores.");

  const { data: incidencias, error: incidenciasError } = entorno
    ? await supabase
      .from("demo_incidencias_asistencia")
      .select("id_incidencia,id_trabajador,fecha,tipo,minutos_tardanza,observacion")
      .eq("id_demo", entorno.id_demo)
      .gte("fecha", `${mes}-01`)
      .lt("fecha", siguienteMes)
      .order("fecha", { ascending: false })
    : { data: [] as Incidencia[], error: null };
  if (incidenciasError) throw new Error("No se pudieron leer las incidencias.");

  const personas = new Map((trabajadores ?? []).map(t => [
    t.id_trabajador, `${t.nombres} ${t.apellidos}`,
  ]));

  const mensajes: Record<string, string> = {
    guardado: "Incidencia registrada. Si corregiste una anterior, quedó auditada.",
    datos_invalidos: "Revisa el trabajador, fecha, tipo y observaciones.",
    minutos_invalidos: "Una tardanza requiere minutos enteros entre 1 y 1440.",
    error: "No se pudo registrar. Verifica la vigencia de la prueba y la fecha de ingreso.",
  };

  return (
    <main className="min-h-screen bg-slate-100 px-5 py-8 text-slate-900">
      <div className="mx-auto max-w-5xl">
        <Link href="/demo/planillas" className="text-blue-700 underline">
          Volver a planillas
        </Link>
        <h1 className="mt-5 text-3xl font-bold">Incidencias de asistencia</h1>
        <Link href="/demo/revision-incidencias"
          className="mt-4 inline-block rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white">
          Revisar y autorizar incidencias
        </Link>
        <Link href="/demo/sustentos"
          className="ml-3 mt-4 inline-block rounded-lg border border-blue-300 px-5 py-3 font-semibold text-blue-700">
          Adjuntar sustentos privados
        </Link>
        <p className="mt-2 text-slate-600">
          Registra observaciones de prueba por trabajador y fecha. No aplica
          descuentos, vacaciones ni pagos automáticamente.
        </p>

        {estado && mensajes[estado] && (
          <p role={estado === "guardado" ? "status" : "alert"}
            className="mt-5 rounded-xl bg-blue-50 p-4 text-blue-900">
            {mensajes[estado]}
          </p>
        )}

        <section className="mt-6 rounded-xl bg-white p-6 shadow-sm">
          <h2 className="text-xl font-bold">Registrar o corregir una incidencia</h2>
          {habilitado !== true ? (
            <p className="mt-4 rounded-lg bg-amber-50 p-4 text-amber-900">
              Se necesita una demostración activa para registrar incidencias.
            </p>
          ) : !(trabajadores?.length) ? (
            <p className="mt-4">Primero registra trabajadores en la demostración.</p>
          ) : (
            <form action={registrarIncidencia} className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="flex flex-col gap-2 text-sm font-medium">
                Trabajador
                <select name="id_trabajador" required className="rounded-lg border p-3">
                  <option value="">Selecciona trabajador</option>
                  {trabajadores.map(t => (
                    <option key={t.id_trabajador} value={t.id_trabajador}>
                      {t.nombres} {t.apellidos}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-2 text-sm font-medium">
                Fecha de incidencia
                <input type="date" name="fecha" required defaultValue={`${mes}-05`}
                  className="rounded-lg border p-3"/>
              </label>
              <label className="flex flex-col gap-2 text-sm font-medium">
                Tipo
                <select name="tipo" required className="rounded-lg border p-3">
                  {Object.entries(tipos).map(([codigo, descripcion]) =>
                    <option key={codigo} value={codigo}>{descripcion}</option>
                  )}
                </select>
              </label>
              <label className="flex flex-col gap-2 text-sm font-medium">
                Minutos de tardanza (solo para TARDANZA)
                <input type="number" name="minutos_tardanza" min={1} max={1440}
                  placeholder="Ej. 20" className="rounded-lg border p-3"/>
              </label>
              <label className="flex flex-col gap-2 text-sm font-medium sm:col-span-2">
                Observación (máximo 500 caracteres)
                <textarea name="observacion" maxLength={500} rows={2}
                  className="rounded-lg border p-3" placeholder="Dato ficticio de prueba"/>
              </label>
              <button type="submit" className="rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white sm:col-span-2">
                Guardar incidencia
              </button>
            </form>
          )}
          <p className="mt-4 text-xs text-slate-500">
            Una incidencia por trabajador y fecha. Guardar nuevamente esa fecha
            reemplaza el tipo anterior, conservando un registro de auditoría.
          </p>
        </section>

        <section className="mt-6 rounded-xl bg-white p-6 shadow-sm">
          <h2 className="text-xl font-bold">Incidencias registradas</h2>
          <form method="get" className="mt-4 flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-2 text-sm">
              Mes a consultar
              <input type="month" name="periodo" defaultValue={mes} required
                className="rounded-lg border p-3"/>
            </label>
            <button type="submit"
              className="rounded-lg border border-slate-300 px-4 py-3 font-medium">
              Consultar
            </button>
          </form>
          {(incidencias ?? []).length === 0 ? (
            <p className="mt-5 text-slate-600">Aún no hay incidencias en este mes.</p>
          ) : (
            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="p-3">Fecha</th>
                    <th className="p-3">Trabajador</th>
                    <th className="p-3">Tipo</th>
                    <th className="p-3">Observación</th>
                  </tr>
                </thead>
                <tbody>
                  {(incidencias ?? []).map(i => (
                    <tr key={i.id_incidencia} className="border-t">
                      <td className="p-3">{i.fecha}</td>
                      <td className="p-3 font-semibold">{personas.get(i.id_trabajador) ?? "No disponible"}</td>
                      <td className="p-3">{tipos[i.tipo] ?? i.tipo}
                        {i.minutos_tardanza != null && ` (${i.minutos_tardanza} min)`}
                      </td>
                      <td className="p-3">{i.observacion || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        <p className="mt-5 text-xs text-slate-600">
          Modelo informativo. La ausencia de registro no significa asistencia
          confirmada; no se infieren días laborables, permisos pagados ni deducciones.
        </p>
      </div>
    </main>
  );
}

export default function AsistenciasPage(props: Props) {
  return (
    <Suspense fallback={<main className="p-8">Cargando incidencias...</main>}>
      <Contenido {...props}/>
    </Suspense>
  );
}
