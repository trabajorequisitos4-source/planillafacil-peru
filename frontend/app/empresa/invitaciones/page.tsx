import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "../../../lib/supabase/server";
import InvitarForm from "./invitar-form";
import { revocarInvitacionEmpresa } from "./actions";

type Props = { searchParams: Promise<{ estado?: string }> };
type Empresa = { id_empresa: string; razon_social: string; estado_verificacion: string };
type Invitacion = {
  id_invitacion: string; correo: string; rol: string; estado: string;
  creado_en: string; vence_en: string; aceptado_en: string | null;
};
async function InvitacionesEmpresaPageContent({ searchParams }: Props) {
  await connection();
  const { estado } = await searchParams;
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");
  const { data: rolDueno, error: rolesError } = await supabase.from("roles").select("id_rol").eq("nombre","DUENO").single();
  if (rolesError || !rolDueno) throw new Error("No se pudo verificar el rol empresarial.");
  const { data: membresias, error: membresiasError } = await supabase
    .from("empresa_usuarios").select("id_empresa").eq("id_usuario",user.id).eq("id_rol",rolDueno.id_rol);
  if (membresiasError) throw new Error("No se pudieron consultar tus empresas.");
  const ids = (membresias ?? []).map(m=>m.id_empresa);
  let empresas: Empresa[] = [];
  if (ids.length) {
    const { data, error } = await supabase.from("empresas")
      .select("id_empresa,razon_social,estado_verificacion").in("id_empresa",ids).neq("estado_verificacion","RECHAZADA");
    if (error) throw new Error("No se pudieron consultar las empresas autorizadas.");
    empresas = (data ?? []) as Empresa[];
  }
  const listas = await Promise.all(empresas.map(async e => {
    const { data, error } = await supabase.rpc("listar_invitaciones_empresa",{p_id_empresa:e.id_empresa});
    if (error) throw new Error("No se pudo consultar el historial de invitaciones.");
    return {empresa:e,items:(data??[]) as Invitacion[]};
  }));
  return (
    <main className="min-h-screen bg-[#f5f6fb] px-4 py-8 text-slate-900">
      <div className="mx-auto max-w-4xl space-y-5">
        <nav className="flex flex-wrap gap-5 text-sm font-semibold text-[#4a55db]">
          <Link href="/dashboard">← Volver al panel</Link>
          <Link href="/empresas">Mis empresas</Link>
        </nav>
        <header>
          <p className="text-xs font-bold uppercase tracking-wider text-[#4a55db]">Administración empresarial</p>
          <h1 className="mt-2 text-3xl font-extrabold">Invitaciones a tu empresa</h1>
          <p className="mt-2 text-sm text-slate-600">Invita por correo y define permisos sin compartir contraseñas.</p>
        </header>
        {estado==="revocada" && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-emerald-900">Invitación revocada correctamente.</p>}
        {estado==="error" && <p role="alert" className="rounded-xl bg-red-50 p-3 text-red-900">No se pudo revocar la invitación.</p>}
        {empresas.length===0 ? (
          <section className="rounded-2xl border bg-white p-6">
            <p className="font-semibold">No tienes una empresa donde seas propietario.</p>
            <p className="mt-2 text-sm text-slate-600">Solo los dueños pueden crear invitaciones. En la demostración puedes seguir revisando tus propios datos.</p>
          </section>
        ) : (
          <>
            <InvitarForm empresas={empresas}/>
            <section className="space-y-3 rounded-2xl border bg-white p-5">
              <h2 className="text-lg font-bold">Estado de invitaciones</h2>
              {listas.every(g=>g.items.length===0) && <p className="text-sm text-slate-500">Todavía no hay invitaciones.</p>}
              {listas.flatMap(g=>g.items.map(i=> (
                <div key={i.id_invitacion} className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 py-4">
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-sm font-semibold">{i.correo}</p>
                    <p className="mt-1 text-xs text-slate-500">{g.empresa.razon_social} · {i.rol} · {i.estado}</p>
                    <p className="mt-1 text-xs text-slate-500">Caduca: {new Date(i.vence_en).toLocaleDateString("es-PE")}</p>
                  </div>
                  {i.estado==="PENDIENTE" && (
                    <form action={revocarInvitacionEmpresa}>
                      <input type="hidden" name="id_invitacion" value={i.id_invitacion}/>
                      <button type="submit" className="rounded-lg border border-red-200 px-3 py-2 text-xs font-bold text-red-700">Revocar</button>
                    </form>
                  )}
                </div>
              )))}
            </section>
          </>
        )}
        <p className="text-xs leading-5 text-slate-500">Las empresas pendientes de verificación no pueden operar nóminas reales. El rol Revisor no otorga acceso a los pagos ni a las planillas.</p>
      </div>
    </main>
  );
}

export default function InvitacionesEmpresaPage(props: Props) {
  return (
    <Suspense fallback={<main className="min-h-screen bg-[#f5f6fb] p-8 text-sm text-slate-600">Cargando invitaciones…</main>}>
      <InvitacionesEmpresaPageContent {...props}/>
    </Suspense>
  );
}
