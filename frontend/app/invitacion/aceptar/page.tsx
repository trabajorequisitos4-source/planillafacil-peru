import { Suspense } from "react";
import { createHash } from "node:crypto";
import { connection } from "next/server";
import Link from "next/link";
import { createClient } from "../../../lib/supabase/server";
import AceptarForm from "./aceptar-form";

type Props = { searchParams: Promise<{ codigo?: string }> };
type Vista = { empresa: string; rol: string; vence_en: string };
async function AceptarInvitacionPageContent({ searchParams }: Props) {
  await connection();
  const { codigo: param } = await searchParams;
  const codigo = typeof param==="string" ? param : "";
  const valido = /^[0-9a-f]{64}$/.test(codigo);
  const nuevoRegistroHabilitado = process.env.INVITED_SIGNUP_ENABLED === "true";
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const continuar = "/invitacion/aceptar?codigo=" + codigo;
  let vista:Vista|null = null;
  if (valido && user) {
    const huella = createHash("sha256").update(codigo).digest("hex");
    const { data } = await supabase.rpc("consultar_invitacion_empresa", {p_token_hash:huella});
    vista = Array.isArray(data) && data.length===1 ? data[0] as Vista : null;
  }
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#eef0f5] px-4 py-10 text-slate-900">
      <section className="w-full max-w-lg space-y-5 rounded-3xl border bg-white p-7 shadow-lg sm:p-9">
        <Link href="/" className="text-sm font-bold text-[#4a55db]">← PlanillaFácil Perú</Link>
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-[#4a55db]">Acceso por invitación</p>
          <h1 className="mt-3 text-3xl font-extrabold">Unirte a una empresa</h1>
        </div>
        {!valido ? (
          <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">
            Este enlace de invitación no es válido. Solicita uno nuevo al administrador.
          </p>
        ) : !user ? (
          <div className="space-y-4">
            <p className="text-sm leading-6 text-slate-600">Debes iniciar sesión con <strong>exactamente el correo que recibió la invitación</strong>. El enlace solo no otorga acceso.</p>
            <Link href={"/login?continuar="+encodeURIComponent(continuar)}
              className="block rounded-xl bg-[#4a55db] px-5 py-3 text-center font-bold text-white">
              Ya tengo cuenta · Iniciar sesión
            </Link>
            {nuevoRegistroHabilitado ? (
              <Link href={"/registro?codigo="+codigo}
                className="block rounded-xl border border-[#4a55db] px-5 py-3 text-center font-bold text-[#4a55db]">
                No tengo cuenta · Registrarme
              </Link>
            ) : (
              <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                Por ahora solo pueden aceptar cuentas existentes con correo verificado. El registro nuevo se habilitará cuando esté listo el envío de confirmaciones.
              </p>
            )}
          </div>
        ) : !vista ? (
          <div className="space-y-3">
            <p className="text-sm text-slate-700">Sesión actual: <strong>{user.email}</strong></p>
            <p role="alert" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
              No hay una invitación vigente para este correo. Puede estar vencida, utilizada o destinada a otra cuenta. Verifica también que tu correo esté confirmado.
            </p>
            <Link href={"/login?continuar="+encodeURIComponent(continuar)}
              className="block text-sm font-bold text-[#4a55db] underline">Cambiar de cuenta</Link>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-slate-600">Sesión confirmada: <strong>{user.email}</strong></p>
            <div className="rounded-2xl border bg-[#f5f6ff] p-5">
              <p className="text-xs font-bold uppercase text-slate-500">Empresa que te invita</p>
              <p className="mt-2 text-lg font-extrabold">{vista.empresa}</p>
              <p className="mt-2 text-sm text-slate-700">Rol: <strong>{vista.rol}</strong></p>
              <p className="mt-1 text-xs text-slate-500">Vence: {new Date(vista.vence_en).toLocaleDateString("es-PE")}</p>
            </div>
            <p className="text-xs leading-5 text-slate-600">Aceptar registrará tu membresía en esta empresa, pero no habilita pagos reales ni permite administrar sin autorización.</p>
            <AceptarForm codigo={codigo}/>
          </div>
        )}
      </section>
    </main>
  );
}

export default function AceptarInvitacionPage(props: Props) {
  return (
    <Suspense fallback={<main className="min-h-screen bg-[#f5f6fb] p-8 text-sm text-slate-600">Comprobando invitación…</main>}>
      <AceptarInvitacionPageContent {...props}/>
    </Suspense>
  );
}
