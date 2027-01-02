"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "../../lib/supabase/client";

// Datos de ejemplo: abren la práctica con información ficticia, sin cuenta ni base de datos.
const DEMO = { correo: "demo@ejemplo.com", clave: "practica", codigo: "246810" };
const ROLES = [["dueno", "Dueño", "/practica"], ["contador", "Contador", "/practica/planilla"], ["trabajador", "Trabajador", "/practica/portal"]];

const campo = "mt-2 h-11 w-full rounded-xl border border-line bg-surface px-3.5";
const principal = "h-13 w-full rounded-xl bg-brand px-7 py-3.5 font-semibold text-white transition hover:bg-brand-strong active:scale-[0.98] disabled:opacity-60";

export default function LoginPage() {
  const router = useRouter();
  const [rol, setRol] = useState("dueno");
  const [email, setEmail] = useState(DEMO.correo);
  const [password, setPassword] = useState(DEMO.clave);
  const [codigo, setCodigo] = useState("");
  const [paso, setPaso] = useState<1 | 2>(1);
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [signedInAs, setSignedInAs] = useState<string | null>(null);
  const [error, setError] = useState("");
  // Destino único validado desde el navegador.
  const [continuar] = useState(() => {
    if (typeof window === "undefined") return "/dashboard";
    const pedido = new URLSearchParams(window.location.search).get("continuar");
    return pedido && /^\/invitacion\/aceptar\?codigo=[0-9a-f]{64}$/.test(pedido) ? pedido : "/dashboard";
  });

  useEffect(() => {
    let active = true;
    // Lectura local, solo para mostrar; el servidor valida cada página.
    createClient().auth.getSession().then(({ data }) => { if (active) setSignedInAs(data.session?.user.email ?? null); }).catch(() => {});
    return () => { active = false; };
  }, []);

  async function cerrarSesion() {
    const { error: logoutError } = await createClient().auth.signOut({ scope: "local" });
    if (logoutError) { setError("No pudimos cerrar la sesión en este navegador."); return; }
    setSignedInAs(null);
    router.refresh();
  }

  async function ingresar(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    setError("");
    if (email.trim().toLowerCase() === DEMO.correo) {
      if (password !== DEMO.clave) { setError("La contraseña de ejemplo es: practica"); return; }
      setPaso(2);
      return;
    }
    if (signedInAs) { setError("Ya hay una sesión abierta. Ciérrala para entrar con otra cuenta."); return; }
    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error: loginError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (loginError || !data.user) { setError("No se pudo iniciar sesión. Comprueba el correo y la contraseña."); return; }
      setPassword("");
      // HU010: si la cuenta tiene doble factor, falta el código de la app.
      const { data: nivel } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      window.location.assign(nivel?.nextLevel === "aal2" && nivel.currentLevel !== "aal2"
        ? `/login/verificar?continuar=${encodeURIComponent(continuar)}` : continuar);
    } catch {
      setError("No se pudo conectar. Revisa tu internet e inténtalo nuevamente.");
    } finally {
      setLoading(false);
    }
  }

  function verificar(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (codigo.length < 6) { setError("Faltan números. Son 6."); return; }
    if (codigo !== DEMO.codigo) { setError("El código no coincide. Revisa el que aparece en pantalla."); return; }
    router.push(ROLES.find(([v]) => v === rol)![2]);
  }

  return (
    <main className="min-h-screen bg-canvas px-4 py-10 text-ink sm:py-16">
      <div className="mx-auto w-full max-w-lg">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{paso === 1 ? "Ingresa a tu práctica" : "Confirma que eres tú"}</h1>
        <p className="mb-6 mt-2 text-lg text-muted">{paso === 1 ? "Paso 1 de 2. Ya llenamos los datos de ejemplo." : "Paso 2 de 2. Escribe el código de 6 números."}</p>

        {signedInAs && paso === 1 && (
          <div role="status" className="entra mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-brand-soft p-4 text-sm">
            <span className="break-all">Sesión abierta: <strong>{signedInAs}</strong></span>
            <span className="flex gap-4 font-semibold text-brand">
              <Link href={continuar} className="underline">{continuar === "/dashboard" ? "Ir a mi panel" : "Ver mi invitación"}</Link>
              <button type="button" onClick={cerrarSesion} className="underline">Salir</button>
            </span>
          </div>
        )}

        <div key={paso} className="entra rounded-2xl border border-line bg-surface p-5 sm:p-6">
          {paso === 1 ? (
            <form onSubmit={ingresar} className="grid gap-5">
              <fieldset>
                <legend className="mb-2 text-sm font-semibold">¿Cómo quieres entrar?</legend>
                <div className="grid grid-cols-1 gap-2 min-[26rem]:grid-cols-3">
                  {ROLES.map(([valor, texto]) => (
                    <label key={valor} className="flex min-h-11 cursor-pointer items-center rounded-xl border border-line px-4 py-2 text-sm font-semibold transition hover:bg-brand-soft has-checked:border-brand has-checked:bg-brand has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand">
                      <input type="radio" name="rol" value={valor} checked={rol === valor} onChange={() => setRol(valor)} className="sr-only" />{texto}
                    </label>
                  ))}
                </div>
              </fieldset>
              <label className="text-sm font-semibold">Correo
                <input type="email" required maxLength={254} autoComplete="email" value={email} onFocus={e => e.target.select()} onChange={e => setEmail(e.target.value)} className={campo} />
              </label>
              <div>
                <label htmlFor="clave" className="text-sm font-semibold">Contraseña</label>
                <div className="relative">
                  <input id="clave" type={visible ? "text" : "password"} required autoComplete="current-password" value={password} onFocus={e => e.target.select()} onChange={e => setPassword(e.target.value)} className={`${campo} pr-20`} />
                  <button type="button" onClick={() => setVisible(v => !v)} aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"} className="absolute bottom-0 right-3 h-11 text-xs font-bold text-brand">{visible ? "Ocultar" : "Mostrar"}</button>
                </div>
              </div>
              <button type="submit" disabled={loading} className={principal}>{loading ? "Ingresando..." : "Continuar"}</button>
              <Link href="/recuperar" className="text-center text-sm font-semibold text-brand underline underline-offset-4">Olvidé mi contraseña</Link>
              <p className="text-sm text-muted">Los datos de ejemplo abren una práctica ficticia. Si tienes cuenta, reemplázalos por tu correo y contraseña.</p>
            </form>
          ) : (
            <form onSubmit={verificar} noValidate className="grid gap-5">
              <p className="rounded-xl bg-brand-soft p-4 text-center">Tu código de práctica es <strong className="text-xl tracking-widest">{DEMO.codigo}</strong></p>
              <label className="text-sm font-semibold">Código de verificación
                <input inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus value={codigo} onChange={e => setCodigo(e.target.value.replace(/\D/g, ""))} className={`${campo} h-14 text-center text-2xl tracking-[0.5em]`} />
              </label>
              <button type="submit" className={principal}>Verificar e ingresar</button>
              <button type="button" onClick={() => { setPaso(1); setCodigo(""); setError(""); }} className="text-sm font-semibold text-brand underline">Volver</button>
              <p className="text-sm text-muted">No enviamos mensajes ni correos. El código está en esta pantalla.</p>
            </form>
          )}
          {error && <p role="alert" className="mt-4 rounded-xl bg-alerta-fondo p-3 text-sm text-alerta">{error}</p>}
        </div>
        <p className="mt-4 text-xs text-muted">Al ingresar aceptas los <Link href="/terminos" className="underline">términos</Link> y declaras haber leído la <Link href="/privacidad" className="underline">política de privacidad</Link>.</p>
      </div>
    </main>
  );
}
