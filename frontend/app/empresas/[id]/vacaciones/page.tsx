import { Suspense } from "react";
import { connection } from "next/server";
import { fechaPe } from "../../../../lib/mensajes-sprint2";
import { pilotoHabilitado } from "../../../../lib/mype/publicacion";
import { eliminarVacaciones, guardarVacaciones } from "../../beneficios-actions";
import { Encabezado, botonPrimario, botonSecundario, campo, etiqueta } from "../../ui";
import { AvisosPlanilla, PlanillaNoPublicada, SinAcceso, contextoEmpresa } from "../../ui-planillas";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ trabajador?: string; estado?: string; error?: string }> };

// HU042 Registrar · HU043 Buscar saldo · HU044 Cambiar fechas · HU045 Eliminar.
async function Contenido({ params, searchParams }: Props) {
  await connection();
  const [{ id }, { trabajador, estado, error }] = await Promise.all([params, searchParams]);
  if (!pilotoHabilitado()) return <PlanillaNoPublicada />;
  const { supabase, empresa, rol } = await contextoEmpresa(id);
  if (!["DUENO", "RRHH", "CONTADOR"].includes(rol)) return <SinAcceso />;
  const [personas, saldos, vacaciones] = await Promise.all([
    supabase.from("trabajadores").select("id_trabajador,nombres,apellidos,estado").eq("id_empresa", id).order("apellidos"),
    supabase.rpc("saldos_vacaciones", { p_id_empresa: id }),
    supabase.from("vacaciones").select("id_vacacion,id_trabajador,fecha_inicio,fecha_fin,dias,adelanto")
      .eq("id_empresa", id).eq("estado", "PROGRAMADA").order("fecha_inicio", { ascending: false }),
  ]);
  if (personas.error || saldos.error || vacaciones.error) throw new Error("No se pudieron consultar las vacaciones.");
  const saldo = new Map(((saldos.data ?? []) as { id_trabajador: string; ganados: number; gozados: number; saldo: number }[]).map(s => [s.id_trabajador, s]));
  const visibles = (personas.data ?? []).filter(p => !trabajador || p.id_trabajador === trabajador);
  const activos = (personas.data ?? []).filter(p => p.estado === "ACTIVO");
  const edita = rol === "DUENO" || rol === "RRHH";
  const hoy = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Lima" }).format(new Date());

  return (
    <main className="min-h-screen px-4 py-8">
      <div className="mx-auto max-w-3xl space-y-5">
        <Encabezado grupo={empresa.razon_social} titulo="Vacaciones" texto="Elige a la persona, el primer día y cuántos días saldrá." />
        <AvisosPlanilla estado={estado} error={error} />
        {edita && activos.length > 0 && (
          <form action={guardarVacaciones} className="grid gap-3 rounded-2xl border border-line bg-surface p-5 sm:grid-cols-3">
            <input type="hidden" name="empresa" value={id} />
            <label className={etiqueta}>Trabajador
              <select name="trabajador" className={campo}>{activos.map(p => <option key={p.id_trabajador} value={p.id_trabajador}>{p.nombres} {p.apellidos}</option>)}</select>
            </label>
            <label className={etiqueta}>Primer día<input type="date" name="inicio" required className={campo} /></label>
            <label className={etiqueta}>Días<input type="number" name="dias" min={1} max={30} defaultValue={15} required className={campo} /></label>
            <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="adelanto" value="si" /> Es un adelanto acordado por escrito</label>
            <button className={botonPrimario}>Registrar vacaciones</button>
          </form>
        )}
        <form role="search" className="flex flex-wrap items-end gap-3">
          <label className={etiqueta}>Buscar trabajador
            <select name="trabajador" defaultValue={trabajador ?? ""} className={campo}>
              <option value="">Todos</option>
              {(personas.data ?? []).map(p => <option key={p.id_trabajador} value={p.id_trabajador}>{p.nombres} {p.apellidos}</option>)}
            </select>
          </label>
          <button className={botonSecundario}>Buscar</button>
        </form>
        {visibles.map(p => {
          const s = saldo.get(p.id_trabajador);
          return (
            <section key={p.id_trabajador} className="rounded-2xl border border-line bg-surface p-4 text-sm">
              <h2 className="text-base font-bold">{p.nombres} {p.apellidos}</h2>
              <p className="text-muted">Ganados {s?.ganados ?? 0} · Gozados o programados {s?.gozados ?? 0} · <strong className="text-ink">Saldo {s?.saldo ?? 0} días</strong></p>
              {(vacaciones.data ?? []).filter(v => v.id_trabajador === p.id_trabajador).map(v => (
                <div key={v.id_vacacion} className="mt-3 border-t border-line pt-3">
                  <p>Del {fechaPe(v.fecha_inicio)} al {fechaPe(v.fecha_fin)} · {v.dias} días{v.adelanto ? " · adelanto" : ""}</p>
                  {edita && v.fecha_inicio > hoy && (
                    <details className="mt-2">
                      <summary className="cursor-pointer font-semibold text-brand">Cambiar o eliminar</summary>
                      <form action={guardarVacaciones} className="mt-3 flex flex-wrap items-end gap-3">
                        <input type="hidden" name="empresa" value={id} />
                        <input type="hidden" name="vacacion" value={v.id_vacacion} />
                        <label className={etiqueta}>Primer día<input type="date" name="inicio" defaultValue={v.fecha_inicio} required className={campo} /></label>
                        <label className={etiqueta}>Días<input type="number" name="dias" min={1} max={30} defaultValue={v.dias} required className={campo} /></label>
                        <label className="flex items-center gap-2"><input type="checkbox" name="adelanto" value="si" defaultChecked={v.adelanto} /> Adelanto</label>
                        <button className={botonSecundario}>Guardar</button>
                      </form>
                      <form action={eliminarVacaciones} className="mt-3">
                        <input type="hidden" name="empresa" value={id} />
                        <input type="hidden" name="vacacion" value={v.id_vacacion} />
                        <button className={botonSecundario}>Eliminar estas vacaciones</button>
                      </form>
                    </details>
                  )}
                </div>
              ))}
            </section>
          );
        })}
        {visibles.length === 0 && <p className="rounded-2xl border border-line bg-surface p-5 text-sm">Primero registra trabajadores.</p>}
      </div>
    </main>
  );
}

export default function Page(props: Props) {
  return <Suspense fallback={<p className="p-8 text-sm">Cargando vacaciones…</p>}><Contenido {...props} /></Suspense>;
}
