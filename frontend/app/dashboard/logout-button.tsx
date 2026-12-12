
"use client";

import { useState } from "react";
import { createClient } from "../../lib/supabase/client";

export default function LogoutButton() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleLogout() {
    setLoading(true);
    setError("");

    const supabase = createClient();

    try {
      const { error: logoutError } =
        await supabase.auth.signOut();

      if (logoutError) {
        setError("No se pudo cerrar la sesión.");
        return;
      }

      window.location.replace("/login?sesion_cerrada=1");
    } catch {
      setError("Ocurrió un error. Inténtalo nuevamente.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="shrink-0">
      <button
        type="button"
        onClick={handleLogout}
        disabled={loading}
        className="rounded-xl border border-[#e3e5ee] bg-white px-3 py-2.5 text-xs font-semibold text-slate-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
      >
        {loading ? "Saliendo..." : "Salir"}
      </button>

      {error && (
        <p role="alert" className="mt-2 text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
