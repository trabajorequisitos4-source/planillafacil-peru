"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "../../../lib/supabase/client";
import { destinoSeguro } from "../../../lib/destino-seguro";

// HU010 · Segundo paso del inicio de sesión: código de la app autenticadora.
export default function VerificarCodigoPage() {
  const router = useRouter();
  const [idFactor, setIdFactor] = useState("");
  const [codigo, setCodigo] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let activo = true;
    createClient().auth.mfa.listFactors().then(({ data, error: factoresError }) => {
      if (!activo) return;
      if (factoresError) { router.replace("/login"); return; }
      const factor = data.totp.find((f) => f.status === "verified");
      if (!factor) { router.replace("/dashboard"); return; }
      setIdFactor(factor.id);
    });
    return () => { activo = false; };
  }, [router]);

  async function verificar(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!/^\d{6}$/.test(codigo)) { setError("El código tiene 6 dígitos."); return; }
    setLoading(true);
    try {
      const supabase = createClient();
      const { error: verificarError } = await supabase.auth.mfa.challengeAndVerify({ factorId: idFactor, code: codigo });
      if (verificarError) {
        setError("Código incorrecto o vencido. Escribe el código que muestra tu app ahora.");
        setCodigo("");
        return;
      }
      const continuar = destinoSeguro(new URLSearchParams(window.location.search).get("continuar"));
      router.replace(continuar);
      router.refresh();
    } catch {
      setError("No se pudo verificar el código. Inténtalo nuevamente.");
    } finally {
      setLoading(false);
    }
  }

  async function cancelar() {
    await createClient().auth.signOut({ scope: "local" });
    window.location.replace("/login");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#eef0f4] px-4 py-8 text-[#1e2336]">
      <div className="w-full max-w-md rounded-[24px] border border-[#e1e3ec] bg-white p-8 shadow-[0_22px_70px_rgba(39,49,94,.08)]">
        <p className="text-xs font-bold uppercase tracking-wider text-[#4a55db]">Verificación en dos pasos</p>
        <h1 className="mt-2 text-2xl font-extrabold">Escribe tu código</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Abre tu app autenticadora (Google Authenticator, Microsoft Authenticator u otra) y escribe
          el código de 6 dígitos de PlanillaFácil.
        </p>
        <form onSubmit={verificar} className="mt-6 space-y-5">
          <div>
            <label htmlFor="codigo" className="text-sm font-semibold">Código de verificación</label>
            <input id="codigo" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required
              value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ""))} placeholder="000000"
              className="mt-2 w-full rounded-xl border border-[#d6d9e5] p-3.5 text-center text-2xl tracking-[0.5em] outline-none focus:border-[#4a55db] focus:ring-2 focus:ring-[#4a55db]/15" />
          </div>
          {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
          <button type="submit" disabled={loading || !idFactor}
            className="w-full rounded-xl bg-[#4a55db] px-6 py-4 text-sm font-bold text-white hover:bg-[#3945c5] disabled:opacity-60">
            {loading ? "Verificando..." : "Verificar →"}
          </button>
        </form>
        <button type="button" onClick={cancelar} className="mt-5 w-full text-center text-sm font-semibold text-slate-600 hover:underline">
          Cancelar e iniciar sesión con otra cuenta
        </button>
        <p className="mt-6 border-t border-[#eef0f5] pt-4 text-xs text-slate-500">
          ¿Perdiste tu celular? <Link href="/ayuda" className="font-semibold text-[#4a55db] hover:underline">Revisa la ayuda</Link>.
        </p>
      </div>
    </main>
  );
}
