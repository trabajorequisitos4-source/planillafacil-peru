"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "../../../lib/supabase/client";

type Factor = { id: string; friendly_name?: string; status: string; created_at: string };
type Inscripcion = { id: string; qr: string; secreto: string };

// Lee el correo y los factores verificados del usuario (null si no hay sesión).
async function leerEstado(): Promise<{ email: string; factores: Factor[] } | null> {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.auth.mfa.listFactors();
  return { email: user.email ?? "", factores: (data?.totp ?? []).filter((f) => f.status === "verified") };
}

// HU010 · Activar o desactivar el doble factor con una app autenticadora (TOTP).
export default function SeguridadCuentaPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [factores, setFactores] = useState<Factor[]>([]);
  const [inscripcion, setInscripcion] = useState<Inscripcion | null>(null);
  const [codigo, setCodigo] = useState("");
  const [loading, setLoading] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");

  const cargar = useCallback(async () => {
    const estado = await leerEstado();
    if (!estado) { router.replace("/login"); return; }
    setEmail(estado.email);
    setFactores(estado.factores);
  }, [router]);

  useEffect(() => {
    leerEstado().then((estado) => {
      if (!estado) { router.replace("/login"); return; }
      setEmail(estado.email);
      setFactores(estado.factores);
    });
  }, [router]);

  async function iniciarActivacion() {
    setError(""); setMensaje(""); setLoading(true);
    try {
      const supabase = createClient();
      // Elimina intentos anteriores sin terminar para poder empezar de nuevo.
      const { data: lista } = await supabase.auth.mfa.listFactors();
      for (const f of lista?.all ?? []) {
        if (f.status === "unverified") await supabase.auth.mfa.unenroll({ factorId: f.id });
      }
      const { data, error: inscripcionError } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: `PlanillaFácil ${new Date().toISOString().slice(0, 10)}`,
      });
      if (inscripcionError || !data) { setError("No se pudo iniciar la activación. Inténtalo nuevamente."); return; }
      setInscripcion({ id: data.id, qr: data.totp.qr_code, secreto: data.totp.secret });
    } finally {
      setLoading(false);
    }
  }

  async function confirmarActivacion(e: React.FormEvent) {
    e.preventDefault();
    if (!inscripcion) return;
    setError("");
    if (!/^\d{6}$/.test(codigo)) { setError("El código tiene 6 dígitos."); return; }
    setLoading(true);
    try {
      const supabase = createClient();
      const { error: verificarError } = await supabase.auth.mfa.challengeAndVerify({ factorId: inscripcion.id, code: codigo });
      if (verificarError) { setError("Código incorrecto. Escribe el código que muestra la app en este momento."); return; }
      await supabase.rpc("sincronizar_mfa");
      setInscripcion(null);
      setCodigo("");
      setMensaje("Listo. Desde ahora te pediremos el código cada vez que inicies sesión.");
      await cargar();
    } finally {
      setLoading(false);
    }
  }

  async function desactivar(idFactor: string) {
    if (!window.confirm("¿Desactivar la verificación en dos pasos?")) return;
    setError(""); setMensaje(""); setLoading(true);
    try {
      const supabase = createClient();
      const { error: bajaError } = await supabase.auth.mfa.unenroll({ factorId: idFactor });
      if (bajaError) { setError("No se pudo desactivar. Vuelve a iniciar sesión e inténtalo nuevamente."); return; }
      // La sesión vuelve a AAL1 al no tener factores verificados.
      await supabase.auth.refreshSession();
      await supabase.rpc("sincronizar_mfa");
      setMensaje("Verificación en dos pasos desactivada.");
      await cargar();
    } finally {
      setLoading(false);
    }
  }

  const activo = factores.length > 0;

  return (
    <main className="min-h-screen bg-[#f5f6fb] px-4 py-8 text-slate-900">
      <div className="mx-auto max-w-3xl space-y-5">
        <nav className="flex flex-wrap gap-5 text-sm font-semibold text-[#4a55db]">
          <Link href="/dashboard">← Volver al panel</Link>
        </nav>
        <header>
          <p className="text-xs font-bold uppercase tracking-wider text-[#4a55db]">Mi cuenta</p>
          <h1 className="mt-2 text-3xl font-extrabold">Seguridad de la cuenta</h1>
          <p className="mt-2 break-all text-sm text-slate-600">{email}</p>
        </header>

        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">Verificación en dos pasos</h2>
              <p className="mt-1 text-sm text-slate-600">Además de tu contraseña, te pediremos un código de 6 dígitos que genera una app en tu celular.</p>
            </div>
            <span className={`rounded-full px-3 py-1 text-xs font-bold ${activo ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-900"}`}>
              {activo ? "Activada" : "Desactivada"}
            </span>
          </div>

          {mensaje && <p role="status" className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">{mensaje}</p>}
          {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-900">{error}</p>}

          {activo && (
            <ul className="mt-5 divide-y divide-slate-100 rounded-xl border border-slate-200">
              {factores.map((f) => (
                <li key={f.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div>
                    <p className="text-sm font-semibold">{f.friendly_name || "App autenticadora"}</p>
                    <p className="text-xs text-slate-500">Activada el {new Date(f.created_at).toLocaleDateString("es-PE")}</p>
                  </div>
                  <button type="button" onClick={() => desactivar(f.id)} disabled={loading}
                    className="rounded-lg border border-red-200 px-3 py-2 text-xs font-bold text-red-700 disabled:opacity-60">Desactivar</button>
                </li>
              ))}
            </ul>
          )}

          {!activo && !inscripcion && (
            <button type="button" onClick={iniciarActivacion} disabled={loading}
              className="mt-5 rounded-xl bg-[#4a55db] px-5 py-3 text-sm font-bold text-white hover:bg-[#3945c5] disabled:opacity-60">
              {loading ? "Preparando..." : "Activar verificación en dos pasos →"}
            </button>
          )}

          {inscripcion && (
            <div className="mt-6 grid gap-6 md:grid-cols-[200px_1fr]">
              <div className="rounded-xl border border-slate-200 bg-white p-3">
                {/* El QR es un SVG que genera Supabase Auth */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={inscripcion.qr} alt="Código QR para la app autenticadora" className="h-auto w-full" />
              </div>
              <form onSubmit={confirmarActivacion} className="space-y-4">
                <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-700">
                  <li>Instala Google Authenticator o Microsoft Authenticator.</li>
                  <li>En la app, elige “Agregar cuenta” y escanea el código QR.</li>
                  <li>Escribe aquí el código de 6 dígitos que aparece.</li>
                </ol>
                <details className="text-sm text-slate-600">
                  <summary className="cursor-pointer">¿No puedes escanear el QR?</summary>
                  <p className="mt-2">Escribe esta clave en la app:</p>
                  <code className="mt-1 block break-all rounded-lg bg-slate-100 p-2 font-mono text-xs">{inscripcion.secreto}</code>
                </details>
                <div>
                  <label htmlFor="codigo" className="text-sm font-semibold">Código de 6 dígitos</label>
                  <input id="codigo" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={codigo}
                    onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ""))} placeholder="000000"
                    className="mt-2 w-48 rounded-xl border border-[#d6d9e5] p-3 text-center text-xl tracking-[0.4em] outline-none focus:border-[#4a55db] focus:ring-2 focus:ring-[#4a55db]/15" />
                </div>
                <div className="flex flex-wrap gap-3">
                  <button type="submit" disabled={loading}
                    className="rounded-xl bg-[#4a55db] px-5 py-3 text-sm font-bold text-white hover:bg-[#3945c5] disabled:opacity-60">
                    {loading ? "Verificando..." : "Confirmar y activar"}
                  </button>
                  <button type="button" onClick={() => setInscripcion(null)}
                    className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50">Cancelar</button>
                </div>
              </form>
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-bold">Contraseña</h2>
          <p className="mt-1 text-sm text-slate-600">Para cambiarla, te enviaremos un enlace a tu correo.</p>
          <Link href="/recuperar" className="mt-4 inline-block rounded-xl border border-indigo-200 px-4 py-2 text-sm font-bold text-[#4a55db] hover:bg-indigo-50">Cambiar mi contraseña</Link>
        </section>
      </div>
    </main>
  );
}
