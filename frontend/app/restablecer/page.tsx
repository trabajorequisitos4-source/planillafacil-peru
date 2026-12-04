"use client";

import Link from "next/link";
import { useState } from "react";
import { createClient } from "../../lib/supabase/client";

// HU011 · Crear la nueva contraseña después de abrir el enlace del correo.
// Misma política que el registro: 12 a 128 caracteres.
export default function RestablecerPage() {
  const [clave, setClave] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [listo, setListo] = useState(false);

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (clave.length < 12 || clave.length > 128) { setError("La contraseña debe tener entre 12 y 128 caracteres."); return; }
    if (clave !== confirmar) { setError("Las contraseñas no coinciden."); return; }
    setLoading(true);
    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setError("El enlace venció o ya fue usado. Solicita uno nuevo."); return; }
      const { error: claveError } = await supabase.auth.updateUser({ password: clave });
      if (claveError) {
        setError(claveError.code === "same_password"
          ? "La nueva contraseña debe ser distinta de la anterior."
          : "No se pudo guardar la contraseña. Solicita un nuevo enlace.");
        return;
      }
      // Cierra todas las sesiones abiertas con la contraseña anterior.
      await supabase.auth.signOut({ scope: "global" });
      setClave(""); setConfirmar("");
      setListo(true);
    } catch {
      setError("No se pudo guardar la contraseña. Inténtalo nuevamente.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#eef0f4] px-4 py-8 text-[#1e2336]">
      <div className="w-full max-w-md rounded-[24px] border border-[#e1e3ec] bg-white p-8 shadow-[0_22px_70px_rgba(39,49,94,.08)]">
        <p className="text-xs font-bold uppercase tracking-wider text-[#4a55db]">Acceso a tu cuenta</p>
        <h1 className="mt-2 text-2xl font-extrabold">Crear nueva contraseña</h1>
        {listo ? (
          <div role="status" className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6 text-emerald-950">
            <p className="font-bold">Contraseña actualizada</p>
            <p>Cerramos tus sesiones abiertas. Inicia sesión con tu nueva contraseña.</p>
            <Link href="/login" className="mt-2 inline-block font-bold text-[#4a55db] hover:underline">Ir a iniciar sesión →</Link>
          </div>
        ) : (
          <form onSubmit={guardar} className="mt-6 space-y-5">
            <div>
              <label htmlFor="clave" className="text-sm font-semibold">Nueva contraseña</label>
              <input id="clave" type="password" required minLength={12} maxLength={128} autoComplete="new-password"
                value={clave} onChange={(e) => setClave(e.target.value)}
                className="mt-2 w-full rounded-xl border border-[#d6d9e5] p-3.5 outline-none focus:border-[#4a55db] focus:ring-2 focus:ring-[#4a55db]/15" />
              <p className="mt-1 text-xs text-slate-500">Mínimo 12 caracteres.</p>
            </div>
            <div>
              <label htmlFor="confirmar" className="text-sm font-semibold">Repite la contraseña</label>
              <input id="confirmar" type="password" required minLength={12} maxLength={128} autoComplete="new-password"
                value={confirmar} onChange={(e) => setConfirmar(e.target.value)}
                className="mt-2 w-full rounded-xl border border-[#d6d9e5] p-3.5 outline-none focus:border-[#4a55db] focus:ring-2 focus:ring-[#4a55db]/15" />
            </div>
            {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
            <button type="submit" disabled={loading}
              className="w-full rounded-xl bg-[#4a55db] px-6 py-4 text-sm font-bold text-white hover:bg-[#3945c5] disabled:opacity-60">
              {loading ? "Guardando..." : "Guardar contraseña →"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
