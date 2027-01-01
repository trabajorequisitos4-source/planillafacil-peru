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
    <main className="min-h-screen bg-canvas px-4 py-5 text-ink sm:px-7 sm:py-9">
      <div className="mx-auto max-w-6xl overflow-hidden rounded-[24px] border border-line bg-surface shadow-[0_22px_70px_rgba(39,49,94,.08)]">
        <header className="flex items-center justify-between border-b border-line px-6 py-5 sm:px-10">
          <Link href="/" className="flex items-center gap-3 text-lg font-extrabold tracking-tight">
            <span className="font-display text-xl font-bold">PlanillaFácil<span className="text-brand"> Perú</span></span>
          </Link>
          <Link href="/" className="text-sm font-semibold text-brand hover:underline">← Volver a la portada</Link>
        </header>
        <div className="grid min-h-[620px] lg:grid-cols-[1fr_1fr]">
          <aside className="hidden bg-[#0b3d30] p-12 text-white lg:flex lg:flex-col lg:justify-center lg:gap-12">
            <div>
              <h1 className="text-[clamp(2.75rem,4.4vw,4.5rem)] font-bold leading-[1.05]">El mes no se cierra <span className="text-[#ffd447]">solo.</span></h1>
              <p className="mt-6 max-w-md text-lg leading-8 text-[#d5e8e0]">Entra y continúa donde quedaste: novedades, planilla, boletas y archivos.</p>
            </div>
            <p className="text-sm text-[#b9d3c8]">Proyecto educativo en desarrollo</p>
          </aside>
          <section className="flex items-center justify-center px-6 py-16 sm:px-12">
            <div className="w-full max-w-[410px]">
              <h2 className="text-3xl font-extrabold tracking-[-.035em]">Bienvenido a PlanillaFácil</h2>
              <p className="mt-3 text-sm leading-6 text-muted">Ingresa para continuar con tu espacio de práctica.</p>
              {checking ? (
                <p role="status" className="mt-8 rounded-xl bg-canvas p-4 text-sm text-slate-600">Comprobando tu sesión...</p>
              ) : signedInAs ? (
                <div className="mt-8 space-y-4">
                  <div role="status" className="rounded-2xl border border-line bg-brand-soft p-5">
                    <p className="text-sm font-bold text-ink">Ya tienes una sesión iniciada</p>
                    <p className="mt-2 break-all text-sm text-slate-700">{signedInAs}</p>
                    <p className="mt-2 text-xs leading-5 text-slate-500">Las pestañas de un mismo navegador pueden compartir la sesión. Para acceder con otra cuenta, primero sal de la actual.</p>
                  </div>
                  <Link href={continuar} className="block rounded-xl bg-brand px-5 py-3.5 text-center text-sm font-bold text-white hover:bg-brand-strong">{continuar==="/dashboard"?"Continuar a mi panel →":"Continuar con mi invitación →"}</Link>
                  <button type="button" disabled={loading} onClick={cambiarCuenta} className="w-full rounded-xl border border-line px-5 py-3.5 text-sm font-semibold text-brand hover:bg-brand-soft disabled:opacity-60">{loading ? "Cerrando sesión..." : "Cambiar de cuenta"}</button>
                </div>
              ) : (
                <form onSubmit={ingresar} className="mt-8 space-y-5">
                  <div>
                    <label htmlFor="correo" className="text-sm font-semibold">Correo electrónico</label>
                    <input id="correo" name="email" type="email" required autoComplete="email" maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} placeholder="correo@ejemplo.com" className="mt-2 w-full rounded-xl border border-line bg-surface p-3.5 outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"/>
                  </div>
                  <div>
                    <div className="flex justify-between gap-2">
                      <label htmlFor="clave" className="text-sm font-semibold">Contraseña</label>
                    </div>
                    <div className="relative mt-2">
                      <input id="clave" name="password" type={visible?"text":"password"} required autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Tu contraseña" className="w-full rounded-xl border border-line bg-surface p-3.5 pr-20 outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"/>
                      <button type="button" onClick={()=>setVisible(v=>!v)} aria-label={visible?"Ocultar contraseña":"Mostrar contraseña"} className="absolute inset-y-0 right-3 text-xs font-bold text-brand">{visible?"Ocultar":"Mostrar"}</button>
                    </div>
                  </div>
                  <button type="submit" disabled={loading} className="w-full rounded-xl bg-brand px-6 py-4 text-sm font-bold text-white hover:bg-brand-strong disabled:opacity-60">{loading?"Ingresando...":"Iniciar sesión"}</button>
                  <p className="text-center text-sm">
                    <Link href="/recuperar" className="font-semibold text-brand hover:underline">¿Olvidaste tu contraseña?</Link>
                  </p>
                  <p className="text-center text-xs leading-5 text-muted">
                    Por ahora solo se aceptan cuentas registradas y con correo verificado. El registro nuevo está pausado mientras se configura el correo.
                  </p>
                </form>
              )}
              {error && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
              <p className="mt-8 border-t border-line pt-5 text-xs leading-5 text-muted">Esta versión utiliza datos ficticios. No emite boletas oficiales ni autoriza pagos laborales.</p>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
