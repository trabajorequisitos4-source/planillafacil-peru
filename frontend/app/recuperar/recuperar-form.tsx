"use client";

import { useState } from "react";
import { createClient } from "../../lib/supabase/client";

export function RecuperarForm() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [enviado, setEnviado] = useState(false);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      await createClient().auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/auth/callback?next=/restablecer`,
      });
    } finally {
      // Siempre el mismo mensaje: no revela si el correo está registrado.
      setEnviado(true);
      setLoading(false);
    }
  }

  if (enviado) {
    return (
      <p role="status" className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6 text-emerald-950">
        Si el correo está registrado, recibirás un enlace para crear una nueva contraseña.
        Ábrelo en este mismo navegador.
      </p>
    );
  }

  return (
    <form onSubmit={enviar} className="mt-6 space-y-5">
      <p className="text-sm leading-6 text-slate-600">Escribe tu correo y te enviaremos un enlace para crear una nueva contraseña.</p>
      <div>
        <label htmlFor="correo" className="text-sm font-semibold">Correo electrónico</label>
        <input id="correo" type="email" required autoComplete="email" maxLength={254} value={email}
          onChange={(e) => setEmail(e.target.value)} placeholder="correo@ejemplo.com"
          className="mt-2 w-full rounded-xl border border-[#d6d9e5] p-3.5 outline-none focus:border-[#4a55db] focus:ring-2 focus:ring-[#4a55db]/15" />
      </div>
      <button type="submit" disabled={loading}
        className="w-full rounded-xl bg-[#4a55db] px-6 py-4 text-sm font-bold text-white hover:bg-[#3945c5] disabled:opacity-60">
        {loading ? "Enviando..." : "Enviar enlace →"}
      </button>
    </form>
  );
}
