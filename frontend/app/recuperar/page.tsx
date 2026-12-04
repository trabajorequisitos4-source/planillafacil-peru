import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { RecuperarForm } from "./recuperar-form";

// HU011 · Recuperar contraseña. Como el registro, depende del correo (SMTP):
// se habilita con PASSWORD_RECOVERY_ENABLED=true cuando el SMTP esté configurado.
async function RecuperarContenido() {
  await connection();
  const habilitado = process.env.PASSWORD_RECOVERY_ENABLED === "true";
  return habilitado ? (
    <RecuperarForm />
  ) : (
    <p role="status" className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950">
      La recuperación por correo se activará cuando se configure el envío de correos. Mientras tanto,
      si tienes una sesión abierta en otro dispositivo, cambia tu contraseña desde ahí o escribe al equipo de soporte.
    </p>
  );
}

export default function RecuperarPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#eef0f4] px-4 py-8 text-[#1e2336]">
      <div className="w-full max-w-md rounded-[24px] border border-[#e1e3ec] bg-white p-8 shadow-[0_22px_70px_rgba(39,49,94,.08)]">
        <p className="text-xs font-bold uppercase tracking-wider text-[#4a55db]">Acceso a tu cuenta</p>
        <h1 className="mt-2 text-2xl font-extrabold">Recuperar contraseña</h1>
        <Suspense fallback={<p className="mt-5 text-sm text-slate-500">Cargando…</p>}>
          <RecuperarContenido />
        </Suspense>
        <p className="mt-6 text-center text-sm">
          <Link href="/login" className="font-semibold text-[#4a55db] hover:underline">← Volver a iniciar sesión</Link>
        </p>
      </div>
    </main>
  );
}
