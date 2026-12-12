import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import RegistroForm from "./registro-form";

type Props = { searchParams:Promise<{ codigo?: string }> };
async function RegistroPageContent({ searchParams }: Props) {
  await connection();
  const {codigo} = await searchParams;
  const token = typeof codigo==="string" ? codigo : "";
  const nuevoRegistroHabilitado = process.env.INVITED_SIGNUP_ENABLED === "true";
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#eef0f5] px-4 py-10 text-slate-900">
      <section className="w-full max-w-md rounded-3xl border bg-white p-7 shadow-lg sm:p-9">
        <Link href="/" className="text-sm font-bold text-[#4a55db]">← PlanillaFácil Perú</Link>
        <h1 className="mt-5 text-3xl font-extrabold">Crear cuenta invitada</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          Solo podrás unirte a la empresa si verificas el mismo correo al que se envió la invitación.
        </p>
        {!/^[0-9a-f]{64}$/.test(token)
          ? <p role="alert" className="mt-5 rounded-xl bg-amber-50 p-4 text-sm">Abre primero el enlace enviado por el administrador.</p>
          : !nuevoRegistroHabilitado
            ? <div className="mt-5 space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
                <p className="font-bold">Registro de cuentas nuevas pausado</p>
                <p>Por ahora puedes aceptar invitaciones si ya tienes una cuenta con correo verificado. Los correos de confirmación para usuarios nuevos todavía no están configurados.</p>
                <Link className="inline-block font-bold text-[#4a55db] underline" href={"/login?continuar="+encodeURIComponent("/invitacion/aceptar?codigo="+token)}>
                  Ya tengo cuenta · Iniciar sesión
                </Link>
              </div>
            : <RegistroForm codigo={token}/>}
      </section>
    </main>
  );
}

export default function RegistroPage(props: Props) {
  return (
    <Suspense fallback={<main className="min-h-screen bg-[#f5f6fb] p-8 text-sm text-slate-600">Preparando registro…</main>}>
      <RegistroPageContent {...props}/>
    </Suspense>
  );
}
