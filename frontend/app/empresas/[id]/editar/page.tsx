import { Suspense } from "react";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { createClient } from "../../../../lib/supabase/server";
import { UUID } from "../../../../lib/mensajes-sprint2";
import { eliminarEmpresa, modificarEmpresa } from "../../actions";
import CamposEmpresa from "../../form-empresa";
import { Avisos, Encabezado, Migas, botonPrimario, campo, etiqueta } from "../../ui";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> };

// HU015 · Modificar empresa y HU016 · Eliminar empresa (solo el dueño).
async function Contenido({ params, searchParams }: Props) {
  await connection();
  const [{ id }, { error }] = await Promise.all([params, searchParams]);
  if (!UUID.test(id)) notFound();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const [{ data: e }, { data: rol }] = await Promise.all([
    supabase.from("empresas").select("id_empresa,ruc,razon_social,regimen_empresa,fecha_remype").eq("id_empresa", id).maybeSingle(),
    supabase.rpc("mi_rol_en_empresa", { p_id_empresa: id }),
  ]);
  if (!e) notFound();
  if (rol !== "DUENO") {
    return <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Solo el dueño de la empresa puede modificarla.</p>;
  }
  return (
    <>
      <Avisos error={error} />
      <form action={modificarEmpresa} className="space-y-4 rounded-2xl border bg-white p-6 shadow-sm">
        <input type="hidden" name="empresa" value={e.id_empresa} />
        <p className="text-sm text-slate-600">RUC <strong>{e.ruc}</strong> (el RUC no se modifica)</p>
        <CamposEmpresa razon={e.razon_social} regimen={e.regimen_empresa} fecha={e.fecha_remype ?? ""} />
        <button type="submit" className={botonPrimario}>Guardar cambios</button>
      </form>
      <details className="rounded-2xl border border-red-200 bg-white p-5">
        <summary className="cursor-pointer text-sm font-bold text-red-700">Eliminar empresa</summary>
        <form action={eliminarEmpresa} className="mt-3 space-y-3">
          <input type="hidden" name="empresa" value={e.id_empresa} />
          <p className="text-sm text-slate-700">Solo se puede eliminar una empresa registrada por error: sin trabajadores y sin otros colaboradores. Para confirmar, escribe su RUC.</p>
          <label className={etiqueta}>RUC de la empresa
            <input name="ruc_confirmacion" required inputMode="numeric" maxLength={11} className={campo} />
          </label>
          <button type="submit" className="rounded-xl bg-red-700 px-4 py-2.5 text-sm font-bold text-white">Sí, eliminar empresa</button>
        </form>
      </details>
    </>
  );
}

export default function EditarEmpresaPage(props: Props) {
  return (
    <main className="min-h-screen bg-[#f5f6fb] px-4 py-8 text-slate-900">
      <div className="mx-auto max-w-2xl space-y-5">
        <Migas items={[{ href: "/empresas", label: "← Mis empresas" }]} />
        <Encabezado grupo="Empresa y trabajadores" titulo="Editar empresa" />
        <Suspense fallback={<p className="text-sm text-slate-500">Cargando…</p>}><Contenido {...props} /></Suspense>
      </div>
    </main>
  );
}
