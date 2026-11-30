import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "../../lib/supabase/server";

type Props = { searchParams: Promise<{ invitacion?: string }> };
async function MisEmpresasPageContent({ searchParams }: Props) {
  await connection();
  const {invitacion}=await searchParams;
  const supabase=await createClient();
  const {data:{user},error:authError}=await supabase.auth.getUser();
  if(authError||!user) redirect("/login");
  const {data:misRoles,error:rolesError}=await supabase.from("empresa_usuarios")
    .select("id_empresa,id_rol").eq("id_usuario",user.id);
  if(rolesError) throw new Error("No se pudieron consultar tus membresías empresariales.");
  const {data:roles,error:errorRoles}=await supabase.from("roles").select("id_rol,nombre");
  if(errorRoles) throw new Error("No se pudieron comprobar los roles.");
  const mapa=new Map((roles??[]).map(r=>[r.id_rol,r.nombre]));
  const ids=(misRoles??[]).map(r=>r.id_empresa);
  const {data:empresas,error:errorEmpresas}=ids.length
    ? await supabase.from("empresas").select("id_empresa,razon_social,estado_verificacion").in("id_empresa",ids)
    : {data:[],error:null};
  if(errorEmpresas) throw new Error("No se pudieron consultar las empresas.");
  const detalles=(empresas??[]).map(e=>({...e,rol:mapa.get(misRoles?.find(r=>r.id_empresa===e.id_empresa)?.id_rol??"")??"SIN ROL"}));
  return (
    <main className="min-h-screen bg-[#f5f6fb] px-4 py-8 text-slate-900">
      <div className="mx-auto max-w-3xl space-y-5">
        <Link href="/dashboard" className="text-sm font-bold text-[#4a55db]">← Volver al panel</Link>
        <h1 className="text-3xl font-extrabold">Mis empresas</h1>
        {invitacion==="aceptada"&&<p role="status" className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900">Invitación aceptada. Tu vinculación empresarial ya está registrada.</p>}
        {detalles.length===0
          ? <div className="rounded-2xl border bg-white p-5 text-sm">Aún no perteneces a ninguna empresa. Necesitas una invitación de su dueño.</div>
          : detalles.map(e=>(
            <article key={e.id_empresa} className="rounded-2xl border bg-white p-5 shadow-sm">
              <h2 className="text-lg font-bold">{e.razon_social}</h2>
              <p className="mt-2 text-sm text-slate-600">Rol: {e.rol} · Verificación: {e.estado_verificacion}</p>
              {e.estado_verificacion!=="VERIFICADA"&&<p className="mt-2 text-xs text-amber-800">El acceso a nóminas reales permanece bloqueado hasta completar la verificación empresarial.</p>}
              {e.rol==="DUENO" && <Link href="/empresa/invitaciones" className="mt-3 inline-block text-sm font-bold text-[#4a55db] underline">Administrar invitaciones</Link>}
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
      <MisEmpresasPageContent {...props}/>
    </Suspense>
  );
}
