"use client";

import { useState } from "react";

const soles = (n: number) => `S/ ${n.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// Ejemplo educativo: régimen general con ONP (13 %) y EsSalud (9 %). No consulta datos reales.
export default function Calculadora() {
  const [sueldo, setSueldo] = useState(2000);
  const onp = Math.round(sueldo * 13) / 100;
  const essalud = Math.round(sueldo * 9) / 100;
  const total = sueldo + essalud;
  const partes = [
    { nombre: "El trabajador recibe", valor: sueldo - onp, color: "bg-brand" },
    { nombre: "Pensión ONP (13 %)", valor: onp, color: "bg-amber-400" },
    { nombre: "EsSalud que paga la empresa (9 %)", valor: essalud, color: "bg-emerald-400" },
  ];
  return (
    <div className="rounded-2xl border border-line bg-surface p-6 shadow-[0_18px_55px_rgba(74,85,219,.12)] sm:p-9">
      <label className="block">
        <span className="flex flex-wrap items-baseline justify-between gap-2 font-bold">Sueldo mensual<output className="text-3xl font-extrabold text-brand">{soles(sueldo)}</output></span>
        <input type="range" min={1200} max={8000} step={50} value={sueldo} onChange={e => setSueldo(Number(e.target.value))} className="mt-3 w-full border-0" />
      </label>
      <div className="mt-6 flex h-4 overflow-hidden rounded-full" aria-hidden="true">
        {partes.map(p => <div key={p.nombre} className={`${p.color} transition-[width] duration-300`} style={{ width: `${(p.valor / total) * 100}%` }} />)}
      </div>
      <dl className="mt-6 space-y-3 text-sm">
        {partes.map(p => <div key={p.nombre} className="flex items-center gap-3"><span className={`h-3 w-3 shrink-0 rounded-full ${p.color}`} /><dt className="flex-1">{p.nombre}</dt><dd className="font-bold">{soles(p.valor)}</dd></div>)}
        <div className="flex justify-between gap-3 border-t border-line pt-4 text-base font-extrabold"><dt>Costo total del mes</dt><dd>{soles(total)}</dd></div>
      </dl>
    </div>
  );
}
