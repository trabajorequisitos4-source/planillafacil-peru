import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "../../../lib/supabase/server";
import { registrarEmpresa } from "../actions";
import CamposEmpresa from "../form-empresa";
import { Avisos, Encabezado, Migas, botonPrimario, campo, etiqueta } from "../ui";

type Props = { searchParams: Promise<{ error?: string }> };

// HU013 · Registrar empresa con su RUC y régimen laboral.
async function Contenido({ searchParams }: Props) {
  await connection();
  const { error } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return (
    <>
      <Avisos error={error} />
      <form action={registrarEmpresa} className="space-y-4 rounded-2xl border bg-white p-6 shadow-sm">
        <label className={etiqueta}>RUC
          <input name="ruc" required inputMode="numeric" pattern="\d{11}" maxLength={11} placeholder="20604872112" className={campo} />
          <span className="mt-1 block text-xs font-normal text-slate-500">11 dígitos. El sistema comprueba el dígito verificador.</span>
        </label>
        <CamposEmpresa />
        <aside className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <strong>Verificación empresarial pendiente</strong>
          <p>Comprueba el RUC, razón social, estado ACTIVO y condición HABIDO en <a className="underline" href="https://www.gob.pe/565-consulta-de-ruc/565-consultar-el-estado-del-ruc" target="_blank" rel="noopener noreferrer">SUNAT</a> y, si corresponde, la inscripción en <a className="underline" href="https://www.gob.pe/279-registro-de-la-micro-y-pequena-empresa-remype" target="_blank" rel="noopener noreferrer">REMYPE</a>. El formato válido no acredita existencia ni representación. No se realiza consulta automática todavía.</p>
        </aside>
        <p className="text-xs text-slate-500">Al registrarla quedarás como dueño. La empresa empieza «pendiente de verificación»: puedes registrar a tus trabajadores, pero las nóminas reales se habilitan después de verificarla.</p>
        <button type="submit" className={botonPrimario}>Registrar empresa</button>
      </form>
    </>
  );
}

export default function NuevaEmpresaPage(props: Props) {
  return (
    <main className="min-h-screen bg-[#f5f6fb] px-4 py-8 text-slate-900">
      <div className="mx-auto max-w-2xl space-y-5">
        <Migas items={[{ href: "/empresas", label: "← Mis empresas" }]} />
        <Encabezado grupo="Empresa y trabajadores" titulo="Registrar empresa" texto="Registra tu bodega, minimarket o negocio con su RUC." />
        <Suspense fallback={<p className="text-sm text-slate-500">Cargando…</p>}><Contenido {...props} /></Suspense>
      </div>
    </main>
  );
}
