import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "../../lib/supabase/server";
import { Avisos, Encabezado, Migas, REGIMEN_EMPRESA, botonPrimario } from "./ui";

type Props = { searchParams: Promise<{ invitacion?: string; estado?: string; error?: string; q?: string }> };
type Empresa = { id_empresa: string; ruc: string; razon_social: string; regimen_empresa: string; estado_verificacion: string };

async function MisEmpresasPageContent({ searchParams }: Props) {
  await connection();
  const { invitacion, estado, error, q } = await searchParams;
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");
  const { data: misRoles, error: rolesError } = await supabase.from("empresa_usuarios")
    .select("id_empresa,id_rol").eq("id_usuario", user.id);
  if (rolesError) throw new Error("No se pudieron consultar tus membresías empresariales.");
  const { data: roles, error: errorRoles } = await supabase.from("roles").select("id_rol,nombre");
  if (errorRoles) throw new Error("No se pudieron comprobar los roles.");
  const mapa = new Map((roles ?? []).map(r => [r.id_rol, r.nombre]));
  const ids = (misRoles ?? []).map(r => r.id_empresa);
  // HU014 · Buscar por RUC o razón social (entre las empresas que el usuario puede ver).
  const busqueda = (q ?? "").trim().slice(0, 60);
  let consulta = supabase.from("empresas").select("id_empresa,ruc,razon_social,regimen_empresa,estado_verificacion").in("id_empresa", ids).order("razon_social");
  if (busqueda) {
    consulta = /^\d+$/.test(busqueda) ? consulta.like("ruc", `${busqueda}%`) : consulta.ilike("razon_social", `%${busqueda.replace(/[%_\\]/g, "")}%`);
  }
  const { data: empresas, error: errorEmpresas } = ids.length ? await consulta : { data: [], error: null };
  if (errorEmpresas) throw new Error("No se pudieron consultar las empresas.");
  const detalles = ((empresas ?? []) as Empresa[]).map(e => ({
    ...e, rol: mapa.get(misRoles?.find(r => r.id_empresa === e.id_empresa)?.id_rol ?? "") ?? "SIN ROL",
  }));
  return (
    <main className="min-h-screen bg-[#f5f6fb] px-4 py-8 text-slate-900">
      <div className="mx-auto max-w-3xl space-y-5">
        <Migas items={[{ href: "/dashboard", label: "← Volver al panel" }]} />
        <div className="flex flex-wrap items-end justify-between gap-3">
          <Encabezado grupo="Empresa y trabajadores" titulo="Mis empresas" />
          <Link href="/empresas/nueva" className={botonPrimario}>+ Registrar empresa</Link>
        </div>
        {invitacion === "aceptada" && <p role="status" className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900">Invitación aceptada. Tu vinculación empresarial ya está registrada.</p>}
        <Avisos estado={estado} error={error} />
        {ids.length > 0 && (
          <form role="search" className="flex gap-2" action="/empresas">
            <label htmlFor="q" className="sr-only">Buscar por RUC o razón social</label>
            <input id="q" name="q" defaultValue={busqueda} placeholder="Buscar por RUC o razón social" className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm" />
            <button type="submit" className="rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold">Buscar</button>
            {busqueda && <Link href="/empresas" className="self-center text-sm text-[#4a55db] underline">Limpiar</Link>}
          </form>
        )}
        {ids.length === 0
          ? <div className="rounded-2xl border bg-white p-5 text-sm">Aún no perteneces a ninguna empresa. Registra tu negocio con su RUC o pide una invitación a su dueño.</div>
          : detalles.length === 0
            ? <div className="rounded-2xl border bg-white p-5 text-sm">No hay empresas que coincidan con «{busqueda}».</div>
            : detalles.map(e => (
              <article key={e.id_empresa} className="rounded-2xl border bg-white p-5 shadow-sm">
                <h2 className="text-lg font-bold">{e.razon_social}</h2>
                <p className="mt-1 text-sm text-slate-600">RUC {e.ruc} · {REGIMEN_EMPRESA[e.regimen_empresa] ?? e.regimen_empresa}</p>
                <p className="mt-1 text-sm text-slate-600">Rol: {e.rol} · Verificación: {e.estado_verificacion}</p>
                {e.estado_verificacion !== "VERIFICADA" && <p className="mt-2 text-xs text-amber-800">El acceso a nóminas reales permanece bloqueado hasta completar la verificación empresarial.</p>}
                <div className="mt-3 flex flex-wrap gap-4 text-sm font-bold text-[#4a55db]">
                  {["DUENO", "RRHH", "CONTADOR"].includes(e.rol) && <Link href={`/empresas/${e.id_empresa}/trabajadores`} className="underline">Trabajadores</Link>}
                  {["DUENO", "RRHH", "CONTADOR"].includes(e.rol) && <Link href={`/empresas/${e.id_empresa}/planillas`} className="underline">Planillas</Link>}
                  {e.rol === "DUENO" && <Link href={`/empresas/${e.id_empresa}/editar`} className="underline">Editar empresa</Link>}
                  {e.rol === "DUENO" && <Link href="/empresa/invitaciones" className="underline">Administrar invitaciones</Link>}
                </div>
              </article>
            ))}
        <p className="text-xs leading-5 text-slate-500">La pertenencia a una empresa no concede acceso a la demostración personal de otra cuenta ni habilita pagos oficiales.</p>
      </div>
    </main>
  );
}

export default function MisEmpresasPage(props: Props) {
  return (
    <Suspense fallback={<main className="min-h-screen bg-[#f5f6fb] p-8 text-sm text-slate-600">Cargando empresas…</main>}>
      <MisEmpresasPageContent {...props} />
    </Suspense>
  );
}
