import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import {pilotoHabilitado} from "../../../../lib/mype/publicacion";
import { notFound, redirect } from "next/navigation";
import { createClient } from "../../../../lib/supabase/server";
import { UUID, fechaPe, soles } from "../../../../lib/mensajes-sprint2";
import { registrarTrabajador } from "../../actions";
import { Avisos, Encabezado, Migas, REGIMEN_TRABAJADOR, botonPrimario, campo, etiqueta } from "../../ui";
import CamposCondiciones from "./campos-condiciones";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ estado?: string; error?: string; q?: string; ver?: string }> };
type Historial = { vigente_desde: string; vigente_hasta: string | null; regimen_trabajador: string; sueldo_basico: number; sistema_pension: string; codigo_afp: string | null; tipo_comision: string | null; cargo: string };
type Trabajador = { id_trabajador: string; tipo_documento: string; numero_documento: string; nombres: string; apellidos: string; fecha_ingreso: string; fecha_cese: string | null; estado: string; historial_laboral: Historial[] };

// HU017 · Registrar y HU018 · Buscar trabajadores de una empresa.
async function Contenido({ params, searchParams }: Props) {
  await connection();
  const [{ id }, { estado, error, q, ver }] = await Promise.all([params, searchParams]);
  if (!UUID.test(id)) notFound();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/Lima" });
  const [{ data: empresa }, { data: rol }, { data: rmv }] = await Promise.all([
    supabase.from("empresas").select("razon_social,ruc").eq("id_empresa", id).maybeSingle(),
    supabase.rpc("mi_rol_en_empresa", { p_id_empresa: id }),
    supabase.rpc("rmv_vigente", { p_fecha: hoy }),
  ]);
  if (!empresa) notFound();
  if (!["DUENO", "RRHH", "CONTADOR"].includes(String(rol))) {
    return <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Tu rol en esta empresa no permite ver a los trabajadores.</p>;
  }
  const puedeEditar = rol === "DUENO" || rol === "RRHH";
  const filtro = ver === "baja" || ver === "todos" ? ver : "activos";
  const busqueda = (q ?? "").trim().replace(/[,()*%\\]/g, "").slice(0, 60);
  let consulta = supabase.from("trabajadores")
    .select("id_trabajador,tipo_documento,numero_documento,nombres,apellidos,fecha_ingreso,fecha_cese,estado,historial_laboral(vigente_desde,vigente_hasta,regimen_trabajador,sueldo_basico,sistema_pension,codigo_afp,tipo_comision,cargo)")
    .eq("id_empresa", id).order("apellidos").order("nombres");
  if (filtro === "activos") consulta = consulta.eq("estado", "ACTIVO");
  if (filtro === "baja") consulta = consulta.eq("estado", "BAJA");
  if (busqueda) {
    consulta = /^\d+$/.test(busqueda) ? consulta.like("numero_documento", `${busqueda}%`)
      : consulta.or(`apellidos.ilike.*${busqueda}*,nombres.ilike.*${busqueda}*`);
  }
  const { data, error: errorLista } = await consulta;
  if (errorLista) throw new Error("No se pudieron consultar los trabajadores.");
  const lista = (data ?? []) as Trabajador[];
  const actual = (t: Trabajador) => [...t.historial_laboral].sort((a, b) => b.vigente_desde.localeCompare(a.vigente_desde))[0];
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <Encabezado grupo={`${empresa.razon_social} · RUC ${empresa.ruc}`} titulo="Trabajadores" texto={puedeEditar ? "Registra, busca y actualiza a tu personal." : "Tu rol (contador) permite consultar, no modificar."} />
      </div>
      <Avisos estado={estado} error={error} />
      {pilotoHabilitado() && ["DUENO", "CONTADOR"].includes(String(rol)) && <Link className={botonPrimario + " inline-block"} href={`/empresas/${id}/planillas`}>Preparar planilla mensual</Link>}
      <form role="search" className="flex flex-wrap gap-2" action={`/empresas/${id}/trabajadores`}>
        <label htmlFor="q" className="sr-only">Buscar por DNI o nombre</label>
        <input id="q" name="q" defaultValue={busqueda} placeholder="Buscar por DNI o nombre" className="w-full max-w-sm rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm" />
        <select name="ver" defaultValue={filtro} aria-label="Estado" className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm">
          <option value="activos">Activos</option><option value="baja">De baja</option><option value="todos">Todos</option>
        </select>
        <button type="submit" className="rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold">Buscar</button>
      </form>
      <div className="overflow-x-auto rounded-2xl border bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr><th className="p-3">Trabajador</th><th className="p-3">Documento</th><th className="p-3">Cargo</th><th className="p-3 text-right">Sueldo</th><th className="p-3">Pensión</th><th className="p-3">Régimen</th><th className="p-3">Ingreso</th><th className="p-3"></th></tr>
          </thead>
          <tbody>
            {lista.length === 0 && <tr><td colSpan={8} className="p-4 text-slate-500">{busqueda ? `No hay trabajadores que coincidan con «${busqueda}».` : "Todavía no hay trabajadores en esta lista."}</td></tr>}
            {lista.map(t => {
              const h = actual(t);
              return (
                <tr key={t.id_trabajador} className="border-t">
                  <td className="p-3 font-semibold">{t.apellidos}, {t.nombres}{t.estado === "BAJA" && <span className="ml-2 rounded-full bg-slate-200 px-2 py-0.5 text-xs font-bold text-slate-700">Baja {fechaPe(t.fecha_cese)}</span>}</td>
                  <td className="p-3">{t.tipo_documento} {t.numero_documento}</td>
                  <td className="p-3">{h?.cargo}</td>
                  <td className="p-3 text-right">{h ? soles(h.sueldo_basico) : "—"}</td>
                  <td className="p-3">{h?.sistema_pension === "AFP" ? `AFP ${h.codigo_afp} (${h.tipo_comision === "FLUJO" ? "flujo" : "mixta"})` : "ONP"}</td>
                  <td className="p-3">{REGIMEN_TRABAJADOR[h?.regimen_trabajador ?? ""] ?? "—"}</td>
                  <td className="p-3">{fechaPe(t.fecha_ingreso)}</td>
                  <td className="p-3"><Link href={`/empresas/${id}/trabajadores/${t.id_trabajador}`} className="font-bold text-[#4a55db] underline">Ver ficha</Link></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {puedeEditar && (
        <details id="nuevo" open={Boolean(error)} className="rounded-2xl border bg-white p-6 shadow-sm">
          <summary className="cursor-pointer text-base font-bold">+ Registrar trabajador</summary>
          <form action={registrarTrabajador} className="mt-4 space-y-4">
            <input type="hidden" name="empresa" value={id} />
            <div className="grid gap-4 sm:grid-cols-3">
              <label className={etiqueta}>Documento
                <select name="tipo_documento" defaultValue="DNI" className={campo}>
                  <option value="DNI">DNI</option><option value="CE">Carné de extranjería</option><option value="PAS">Pasaporte</option>
                </select>
              </label>
              <label className={etiqueta + " sm:col-span-2"}>Número de documento
                <input name="numero_documento" required maxLength={12} placeholder="45678912" className={campo} />
              </label>
            </div>
            <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900">Identidad declarada: el formato del DNI no confirma su existencia ni titularidad. La consulta RENIEC requiere un servicio autorizado; no está conectada. No se envían datos a terceros.</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={etiqueta}>Nombres<input name="nombres" required minLength={2} maxLength={100} className={campo} /></label>
              <label className={etiqueta}>Apellidos<input name="apellidos" required minLength={2} maxLength={100} className={campo} /></label>
            </div>
            <label className={etiqueta}>Fecha de ingreso
              <input type="date" name="fecha_ingreso" required className={campo + " max-w-xs"} />
              <span className="mt-1 block text-xs font-normal text-slate-500">El régimen laboral se asigna solo: si ingresó antes de la inscripción de la empresa en el REMYPE, conserva el régimen general.</span>
            </label>
            <CamposCondiciones rmv={rmv ? Number(rmv) : null} />
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="tiene_hijos" /> Tiene hijos menores de edad (asignación familiar)</label>
            <button type="submit" className={botonPrimario}>Registrar trabajador</button>
          </form>
        </details>
      )}
    </>
  );
}

export default function TrabajadoresPage(props: Props) {
  return (
    <main className="min-h-screen bg-[#f5f6fb] px-4 py-8 text-slate-900">
      <div className="mx-auto max-w-6xl space-y-5">
        <Migas items={[{ href: "/empresas", label: "← Mis empresas" }]} />
        <Suspense fallback={<p className="text-sm text-slate-500">Cargando trabajadores…</p>}><Contenido {...props} /></Suspense>
      </div>
    </main>
  );
}
