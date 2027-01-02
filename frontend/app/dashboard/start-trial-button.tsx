
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "../../lib/supabase/client";

export default function StartTrialButton() {
  const router = useRouter();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function iniciarPrueba() {
    setLoading(true);
    setError("");

    try {
      const supabase = createClient();

      const { error: rpcError } = await supabase.rpc(
        "iniciar_prueba_gratuita"
      );

      if (rpcError) {
        throw rpcError;
      }

      router.refresh();
    } catch {
      setError("No se pudo activar la prueba gratuita.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mt-6">
      <button
        type="button"
        onClick={iniciarPrueba}
        disabled={loading}
        className="rounded-lg bg-brand px-5 py-3 font-semibold text-white hover:bg-brand-strong disabled:opacity-50"
      >
        {loading
          ? "Activando..."
          : "Activar mis 14 días gratuitos"}
      </button>

      {error && (
        <p role="alert" className="mt-2 text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
