"use client";

import { useActionState } from "react";
import Link from "next/link";
import { crearEmpresaEjemplo } from "../empresas/ejemplo-actions";

export default function CrearEjemplo() {
  const [error, crear, creando] = useActionState(crearEmpresaEjemplo, "");
  return (
    <form action={crear}>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={creando} className="rounded-xl bg-white px-7 py-3.5 font-semibold text-[#3f46b8] transition hover:scale-105 disabled:opacity-60">{creando ? "Creando…" : "Crear empresa de ejemplo"}</button>
        <Link href="/empresas/nueva" className="rounded-xl border border-white/60 px-6 py-3.5 font-semibold">Registrar mi empresa</Link>
      </div>
      {error && <p role="alert" className="mt-3 rounded-xl bg-white p-3 text-sm text-[#9a3412]">{error}</p>}
    </form>
  );
}
