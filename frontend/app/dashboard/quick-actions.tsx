"use client";

import Link from "next/link";
import { useState } from "react";

type Accion = { titulo: string; detalle: string; href: string; icono: string; importante?: boolean };
const acciones: Accion[] = [
  { titulo: "Agregar empleados", detalle: "Registra personal de práctica", href: "/demo/trabajadores", icono: "♙" },
  { titulo: "Completar datos", detalle: "Revisa requisitos y datos faltantes", href: "/dashboard#pendientes", icono: "✓", importante: true },
  { titulo: "Preparar planilla", detalle: "Guía paso a paso de simulación", href: "/demo/preparar-planilla", icono: "▤" },
  { titulo: "Revisar asistencias", detalle: "Permisos, tardanzas y justificantes", href: "/demo/asistencias", icono: "◷" },
  { titulo: "Administrar", detalle: "Invitaciones y permisos empresariales", href: "/empresa/invitaciones", icono: "⚙" },
];

export default function DashboardQuickActions({ pendientes }: { pendientes: number }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <div className="relative w-full sm:w-auto" onKeyDown={e => { if (e.key === "Escape") { setAbierto(false); e.currentTarget.querySelector("button")?.focus(); } }}>
      <button
        type="button"
        aria-expanded={abierto}
        aria-controls="acciones-dashboard"
        onClick={() => setAbierto(v => !v)}
        className="flex w-full items-center justify-between gap-3 rounded-xl bg-brand px-4 py-3 text-sm font-bold text-white shadow-[0_7px_19px_rgba(74,85,219,.16)] transition-colors hover:bg-brand-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:w-auto"
      >
        <span>＋ &nbsp; ¿Qué deseas hacer?</span>
        {pendientes > 0 && <span className="rounded-full bg-white/20 px-2 py-0.5 text-xs" aria-label={`${pendientes} avisos`}>{pendientes}</span>}
        <span aria-hidden="true">{abierto ? "⌃" : "⌄"}</span>
      </button>
      {abierto && (
        <>
          <button tabIndex={-1} aria-label="Cerrar menú de acciones" className="fixed inset-0 z-40 cursor-default" onClick={() => setAbierto(false)} type="button" />
          <div id="acciones-dashboard" role="group" aria-label="Acciones disponibles" className="absolute right-0 top-full z-50 mt-2 w-full min-w-[290px] rounded-2xl border border-line bg-surface p-2 shadow-[0_20px_50px_rgba(29,40,85,.18)] sm:w-[345px]">
            <p className="px-3 pb-2 pt-2 text-xs font-bold uppercase tracking-wider text-muted">Acciones de demostración</p>
            {acciones.map(a => (
              <Link key={a.titulo} href={a.href} onClick={() => setAbierto(false)}
                className="flex items-center gap-3 rounded-xl px-3 py-3 transition-colors hover:bg-brand-soft focus-visible:bg-brand-soft">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-lg font-bold text-brand">{a.icono}</span>
                <span className="min-w-0 flex-1"><span className="block text-sm font-bold text-ink">{a.titulo}</span><span className="mt-0.5 block text-xs text-slate-500">{a.detalle}</span></span>
                {a.importante && pendientes > 0 && <span className="rounded-full bg-amber-100 px-2 py-1 text-xs font-bold text-amber-800">{pendientes}</span>}
              </Link>
            ))}
            <div className="mt-2 rounded-xl bg-amber-50 px-3 py-3 text-xs leading-5 text-amber-900">
              <strong>Realizar pagos:</strong> todavía no está disponible. El motor laboral no está autorizado para pagar sueldos reales.
            </div>
          </div>
        </>
      )}
    </div>
  );
}
