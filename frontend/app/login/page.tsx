"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "../../lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const [signedInAs, setSignedInAs] = useState<string | null>(null);
  const [error, setError] = useState("");
  // Destino único validado desde el navegador, sin actualización sincrónica en un efecto.
  const [continuar] = useState(() => {
    if (typeof window === "undefined") return "/dashboard";
    const pedido = new URLSearchParams(window.location.search).get("continuar");
    return pedido && /^\/invitacion\/aceptar\?codigo=[0-9a-f]{64}$/.test(pedido)
      ? pedido : "/dashboard";
  });

  // Una sesión ya abierta no debe presentarse como un segundo login.
  useEffect(() => {
    let active = true;
    const supabase = createClient();
    supabase.auth.getUser().then(({ data, error: sessionError }) => {
      if (!active) return;
      setSignedInAs(!sessionError ? data.user?.email ?? null : null);
      setChecking(false);
    }).catch(() => { if (active) setChecking(false); });
    return () => { active = false; };
  }, []);

  async function cambiarCuenta() {
    setLoading(true);
    setError("");
    try {
      const supabase = createClient();
      const { error: logoutError } = await supabase.auth.signOut({ scope: "local" });
      if (logoutError) throw logoutError;
      setSignedInAs(null);
      setEmail("");
      setPassword("");
      router.refresh();
    } catch {
      setError("No pudimos cerrar la sesión en este navegador. Inténtalo de nuevo.");
    } finally {
      setLoading(false);
    }
  }

  async function ingresar(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (signedInAs || loading) return;
    setError("");
    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error: loginError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (loginError || !data.user) {
        setError("No se pudo iniciar sesión. Comprueba el correo y la contraseña.");
        return;
      }
      setPassword("");
      // HU010: si la cuenta tiene doble factor, falta el código de la app.
      const { data: nivel } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      const destino = nivel?.nextLevel === "aal2" && nivel.currentLevel !== "aal2"
        ? `/login/verificar?continuar=${encodeURIComponent(continuar)}`
        : continuar;
      router.replace(destino);
      router.refresh();
    } catch {
      setError("No se pudo conectar. Revisa tu internet e inténtalo nuevamente.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#eef0f4] px-4 py-5 text-[#1e2336] sm:px-7 sm:py-9">
      <div className="mx-auto max-w-6xl overflow-hidden rounded-[24px] border border-[#e1e3ec] bg-white shadow-[0_22px_70px_rgba(39,49,94,.08)]">
        <header className="flex items-center justify-between border-b border-[#eff0f5] px-6 py-5 sm:px-10">
          <Link href="/" className="flex items-center gap-3 text-lg font-extrabold tracking-tight">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#4a55db] text-xl italic text-white">P</span>
            PlanillaFácil<span className="text-[#4a55db]">.</span>
          </Link>
          <Link href="/" className="text-sm font-semibold text-[#505bd4] hover:underline">← Volver a la portada</Link>
        </header>
        <div className="grid min-h-[620px] lg:grid-cols-[1fr_1fr]">
          <aside className="relative hidden overflow-hidden bg-[#eff1ff] p-12 lg:flex lg:flex-col lg:justify-center">
            <div aria-hidden="true" className="absolute -right-24 -top-20 h-72 w-72 rounded-full bg-[#d4d8ff] blur-3xl" />
            <div className="relative">
              <p className="text-xs font-extrabold uppercase tracking-[.17em] text-[#5962cb]">Tu espacio de trabajo</p>
              <h1 className="mt-5 text-[clamp(2.6rem,3.7vw,4rem)] font-extrabold leading-[1.13] tracking-[-.05em]">
                Organiza tu equipo.<span className="block text-[#4a55db]">Aprende sin complicarte.</span>
              </h1>
              <p className="mt-6 max-w-md text-base leading-7 text-[#696f8a]">
                Revisa trabajadores, asistencia y conceptos de planilla desde una sola plataforma de demostración.
              </p>
              <div className="mt-10 max-w-md rounded-2xl border border-white bg-white/80 p-6 shadow-sm">
                <p className="text-sm font-bold">Tu próximo paso</p>
                <p className="mt-2 text-sm text-[#687087]">Inicia sesión y continúa donde dejaste tu demostración.</p>
                <div className="mt-5 h-2 overflow-hidden rounded-full bg-[#e7e9f8]"><div className="h-full w-2/3 rounded-full bg-[#4a55db]" /></div>
                <p className="mt-3 text-[11px] text-[#8288a1]">Vista ilustrativa · Sin datos reales</p>
              </div>
            </div>
          </aside>
          <section className="flex items-center justify-center px-6 py-16 sm:px-12">
            <div className="w-full max-w-[410px]">
              <div className="mb-7 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#eef0ff] text-2xl font-extrabold text-[#4a55db]">↗</div>
              <h2 className="text-3xl font-extrabold tracking-[-.035em]">Bienvenido a PlanillaFácil</h2>
              <p className="mt-3 text-sm leading-6 text-[#777d8e]">Ingresa para continuar con tu espacio de práctica.</p>
              {checking ? (
                <p role="status" className="mt-8 rounded-xl bg-[#f6f7fc] p-4 text-sm text-slate-600">Comprobando tu sesión...</p>
              ) : signedInAs ? (
                <div className="mt-8 space-y-4">
                  <div role="status" className="rounded-2xl border border-[#dae4fb] bg-[#f4f7ff] p-5">
                    <p className="text-sm font-bold text-[#303b84]">Ya tienes una sesión iniciada</p>
                    <p className="mt-2 break-all text-sm text-slate-700">{signedInAs}</p>
                    <p className="mt-2 text-xs leading-5 text-slate-500">Las pestañas de un mismo navegador pueden compartir la sesión. Para acceder con otra cuenta, primero sal de la actual.</p>
                  </div>
                  <Link href={continuar} className="block rounded-xl bg-[#4a55db] px-5 py-3.5 text-center text-sm font-bold text-white hover:bg-[#3a44c0]">{continuar==="/dashboard"?"Continuar a mi panel →":"Continuar con mi invitación →"}</Link>
                  <button type="button" disabled={loading} onClick={cambiarCuenta} className="w-full rounded-xl border border-[#ced2e6] px-5 py-3.5 text-sm font-semibold text-[#4a55db] hover:bg-[#f7f8ff] disabled:opacity-60">{loading ? "Cerrando sesión..." : "Cambiar de cuenta"}</button>
                </div>
              ) : (
                <form onSubmit={ingresar} className="mt-8 space-y-5">
                  <div>
                    <label htmlFor="correo" className="text-sm font-semibold">Correo electrónico</label>
                    <input id="correo" name="email" type="email" required autoComplete="email" maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} placeholder="correo@ejemplo.com" className="mt-2 w-full rounded-xl border border-[#d6d9e5] bg-white p-3.5 outline-none focus:border-[#4a55db] focus:ring-2 focus:ring-[#4a55db]/15"/>
                  </div>
                  <div>
                    <div className="flex justify-between gap-2">
                      <label htmlFor="clave" className="text-sm font-semibold">Contraseña</label>
                      <span className="text-xs text-slate-400">Acceso seguro</span>
                    </div>
                    <div className="relative mt-2">
                      <input id="clave" name="password" type={visible?"text":"password"} required autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Tu contraseña" className="w-full rounded-xl border border-[#d6d9e5] bg-white p-3.5 pr-20 outline-none focus:border-[#4a55db] focus:ring-2 focus:ring-[#4a55db]/15"/>
                      <button type="button" onClick={()=>setVisible(v=>!v)} aria-label={visible?"Ocultar contraseña":"Mostrar contraseña"} className="absolute inset-y-0 right-3 text-xs font-bold text-[#4a55db]">{visible?"Ocultar":"Mostrar"}</button>
                    </div>
                  </div>
                  <button type="submit" disabled={loading} className="w-full rounded-xl bg-[#4a55db] px-6 py-4 text-sm font-bold text-white shadow-[0_10px_24px_rgba(74,85,219,.16)] hover:bg-[#3945c5] disabled:opacity-60">{loading?"Ingresando...":"Iniciar sesión →"}</button>
                  <p className="text-center text-sm">
                    <Link href="/recuperar" className="font-semibold text-[#4a55db] hover:underline">¿Olvidaste tu contraseña?</Link>
                  </p>
                  <p className="text-center text-xs leading-5 text-[#9296a5]">
                    Por ahora solo se aceptan cuentas registradas y con correo verificado. El registro nuevo está pausado mientras se configura el correo.
                  </p>
                </form>
              )}
              {error && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
              <p className="mt-8 border-t border-[#eef0f5] pt-5 text-xs leading-5 text-[#8b90a2]">Esta versión utiliza datos ficticios. No emite boletas oficiales ni autoriza pagos laborales.</p>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
