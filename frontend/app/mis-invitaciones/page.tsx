import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "../../lib/supabase/server";
import { responderInvitacion } from "../demo/revision-incidencias/aceptacion-actions";
import { aceptarDesdeBandeja, rechazarDesdeBandeja } from "./actions";

type Props = { searchParams: Promise<{ estado?: string }> };
type InvitacionEmpresa = {
  id_invitacion: string; empresa: string; rol: string; vence_en: string; creado_en: string;
};
type InvitacionRevision = { id_demo: string };
type Historial = {
  id_invitacion: string; empresa: string; rol: string;
  estado: string; creado_en: string; finalizado_en: string | null;
};
const textosEstado: Record<string,string> = {
  ACEPTADA:"Aceptada", RECHAZADA:"Rechazada", REVOCADA:"Revocada",
  EXPIRADA:"Vencida",
};

async function BandejaContent({ searchParams }: Props) {
  await connection();
  const { estado } = await searchParams;
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");
  const [empresaRes, revisionRes, historialRes] = await Promise.all([
    supabase.rpc("listar_mis_invitaciones_empresa"),
    supabase.from("demo_revisores_autorizados")
      .select("id_demo")
      .eq("id_revisor",user.id)
      .eq("activo",true)
      .is("aceptado_en",null),
    supabase.rpc("historial_mis_invitaciones_empresa"),
  ]);
  if (empresaRes.error || revisionRes.error || historialRes.error) {
    throw new Error("No fue posible consultar tus invitaciones.");
  }
  const invitacionesEmpresa = (empresaRes.data ?? []) as InvitacionEmpresa[];
  const invitacionesRevision = (revisionRes.data ?? []) as InvitacionRevision[];
  const total = invitacionesEmpresa.length + invitacionesRevision.length;
  const historial = (historialRes.data ?? []) as Historial[];

  return (
    <main className="min-h-screen bg-[#f5f6fb] px-4 py-8 text-slate-900">
      <div className="mx-auto max-w-3xl space-y-5">
        <Link href="/dashboard" className="text-sm font-bold text-[#4a55db]">← Volver al panel</Link>
        <header>
          <p className="text-xs font-bold uppercase tracking-wider text-[#4a55db]">Centro de notificaciones</p>
          <h1 className="mt-2 text-3xl font-extrabold">Mis invitaciones</h1>
          <p className="mt-2 text-sm text-slate-600">
            Aquí aparecen las invitaciones enviadas a tu cuenta. No necesitas recibir un correo para consultarlas.
          </p>
          <p className="mt-3 text-sm font-semibold text-[#4a55db]">
            {total} invitación{total === 1 ? "" : "es"} pendiente{total === 1 ? "" : "s"}
          </p>
        </header>
        {estado==="rechazada" && (
          <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
            Invitación rechazada. No se ha creado ninguna membresía empresarial.
          </p>
        )}
        {(estado==="invalida"||estado==="error") && (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            No se pudo aceptar. Puede que la invitación haya vencido, fuera retirada o no esté destinada a este correo verificado.
          </p>
        )}
        {total===0 && (
          <section className="rounded-2xl border border-[#e5e8f3] bg-white p-6">
            <h2 className="text-lg font-bold">No tienes invitaciones pendientes</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              El dueño debe generar una invitación desde «Administrar invitaciones», seleccionando exactamente tu correo registrado.
              Las invitaciones no aparecen solo por crear una cuenta.
            </p>
            <Link href="/empresas" className="mt-4 inline-block text-sm font-bold text-[#4a55db] underline">
              Ver mis empresas
            </Link>
          </section>
        )}
        {invitacionesEmpresa.length>0 && (
          <section className="space-y-3" aria-labelledby="empresas-invitan">
            <h2 id="empresas-invitan" className="text-lg font-bold">Invitaciones de empresas</h2>
            {invitacionesEmpresa.map(i=>(
              <article key={i.id_invitacion} className="rounded-2xl border border-[#e5e8f3] bg-white p-5 shadow-sm">
                <h3 className="text-base font-bold">{i.empresa}</h3>
                <p className="mt-2 text-sm text-slate-600">Rol ofrecido: <strong>{i.rol}</strong></p>
                <p className="mt-1 text-xs text-slate-500">Vence: {new Date(i.vence_en).toLocaleDateString("es-PE")}</p>
                <div className="mt-4 flex flex-wrap items-start gap-3">
                  <form action={aceptarDesdeBandeja}>
                    <input type="hidden" name="id_invitacion" value={i.id_invitacion}/>
                    <button type="submit" className="rounded-xl bg-[#4a55db] px-5 py-3 text-sm font-bold text-white hover:bg-[#3944bb]">
                      Aceptar invitación
                    </button>
                  </form>
                  <details className="text-sm">
                    <summary className="cursor-pointer rounded-xl border border-slate-200 px-4 py-3 font-semibold text-slate-700">
                      Rechazar
                    </summary>
                    <form action={rechazarDesdeBandeja}
                      className="mt-2 max-w-xs rounded-xl border border-red-200 bg-red-50 p-3">
                      <p className="text-xs text-red-900">¿Confirmas que no deseas unirte a {i.empresa}?</p>
                      <input type="hidden" name="id_invitacion" value={i.id_invitacion}/>
                      <button type="submit" className="mt-2 rounded-lg bg-red-700 px-3 py-2 text-xs font-bold text-white">
                        Confirmar rechazo
                      </button>
                    </form>
                  </details>
                </div>
                <p className="mt-3 text-xs text-slate-500">La aceptación vincula tu cuenta a esta empresa. No autoriza pagos reales ni te da privilegios de propietario.</p>
              </article>
            ))}
          </section>
        )}
        {invitacionesRevision.length>0 && (
          <section className="space-y-3" aria-labelledby="revisiones-invitan">
            <h2 id="revisiones-invitan" className="text-lg font-bold">Revisión de incidencias</h2>
            {invitacionesRevision.map(i=>(
              <article key={i.id_demo} className="rounded-2xl border border-[#e5e8f3] bg-white p-5 shadow-sm">
                <h3 className="text-base font-bold">Te invitaron a revisar incidencias</h3>
                <p className="mt-2 text-sm text-slate-600">
                  Podrás aprobar, observar o rechazar incidencias de demostración asignadas.
                  No tendrás acceso a otras áreas de la empresa.
                </p>
                <form action={responderInvitacion} className="mt-4 flex flex-wrap gap-3">
                  <input type="hidden" name="id_demo" value={i.id_demo}/>
                  <button type="submit" name="respuesta" value="ACEPTAR"
                    className="rounded-xl bg-[#4a55db] px-5 py-3 text-sm font-bold text-white">
                    Aceptar
                  </button>
                  <button type="submit" name="respuesta" value="RECHAZAR"
                    className="rounded-xl border border-[#e5e8f3] px-5 py-3 text-sm font-bold text-slate-700">
                    Rechazar
                  </button>
                </form>
              </article>
            ))}
          </section>
        )}
        {historial.length>0 && (
          <details className="rounded-2xl border border-[#e5e8f3] bg-white p-5">
            <summary className="cursor-pointer text-sm font-bold text-slate-700">
              Historial de invitaciones ({historial.length})
            </summary>
            <ul className="mt-3 divide-y divide-slate-100">
              {historial.map(i=>(
                <li key={i.id_invitacion} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div>
                    <p className="text-sm font-bold">{i.empresa}</p>
                    <p className="text-xs text-slate-500">Rol: {i.rol}</p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                    {textosEstado[i.estado] ?? i.estado}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        )}
        <p className="text-xs leading-5 text-slate-500">
          Los avisos se actualizan al abrir o recargar la página. No son mensajes de Gmail ni notificaciones push.
        </p>
      </div>
    </main>
  );
}
export default function MisInvitacionesPage(props: Props) {
  return (
    <Suspense fallback={<main className="min-h-screen bg-[#f5f6fb] p-8 text-sm text-slate-600">Consultando invitaciones…</main>}>
      <BandejaContent {...props}/>
    </Suspense>
  );
}
