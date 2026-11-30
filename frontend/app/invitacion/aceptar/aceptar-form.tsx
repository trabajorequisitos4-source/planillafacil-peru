"use client";

import { useState } from "react";
import { aceptarInvitacion } from "./actions";

export default function AceptarForm({ codigo }: { codigo: string }) {
  const [cargando,setCargando]=useState(false);
  const [error,setError]=useState("");
  async function aceptar(event:React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCargando(true);
    setError("");
    try {
      const r=await aceptarInvitacion(new FormData(event.currentTarget));
      if (r?.error) setError(r.error);
    } catch {
      setError("No se pudo procesar la invitación. Inténtalo de nuevo.");
    } finally {
      setCargando(false);
    }
  }
  return (
    <form onSubmit={aceptar} className="mt-6 space-y-3">
      <input type="hidden" name="codigo" value={codigo}/>
      <button type="submit" disabled={cargando}
        className="w-full rounded-xl bg-[#4a55db] px-5 py-3 font-bold text-white disabled:opacity-60">
        {cargando ? "Confirmando…" : "Aceptar invitación y unirme"}
      </button>
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    </form>
  );
}
