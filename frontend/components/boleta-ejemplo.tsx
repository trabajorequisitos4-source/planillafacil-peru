"use client";

import { useState } from "react";

const soles = (n: number) => `S/ ${n.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// Ejemplo de portada: régimen general con ONP (13 %) y EsSalud (9 %). No consulta datos reales.
export default function BoletaEjemplo() {
  const [sueldo, setSueldo] = useState(2000);
  const onp = Math.round(sueldo * 13) / 100;
  const essalud = Math.round(sueldo * 9) / 100;
  const fila = "flex items-baseline justify-between gap-4 py-2.5";
  return (
    <figure className="w-full max-w-[440px]">
      <div className="boleta-papel px-6 pb-9 pt-6 sm:px-8">
        <div className="flex items-baseline justify-between gap-3 border-b-2 border-[#10261f] pb-3">
          <p className="font-display text-xl font-bold">Boleta de pago</p>
          <p className="text-sm text-[#4d6159]">Ejemplo</p>
        </div>
        <label className="mt-5 block text-sm font-semibold">
          <span className="flex items-baseline justify-between gap-3">Sueldo mensual<output className="font-display text-2xl font-bold">{soles(sueldo)}</output></span>
          <input type="range" min={1200} max={6000} step={50} value={sueldo} onChange={e => setSueldo(Number(e.target.value))} className="boleta-rango mt-2 w-full" />
          <span className="block text-xs font-normal text-[#4d6159]">Desliza para cambiar el sueldo</span>
        </label>
        <dl className="mt-4 text-sm">
          <div className={`${fila} border-b border-dashed border-[#c5d1cb]`}><dt>Descuento de pensión, ONP 13 %</dt><dd>− {soles(onp)}</dd></div>
          <div className="-mx-6 bg-[#ffd447] px-6 py-4 sm:-mx-8 sm:px-8">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4"><dt className="font-bold">El trabajador recibe</dt><dd className="font-display text-4xl font-bold">{soles(sueldo - onp)}</dd></div>
          </div>
          <div className={`${fila} border-b border-dashed border-[#c5d1cb]`}><dt>La empresa paga además EsSalud 9 %</dt><dd>{soles(essalud)}</dd></div>
          <div className={`${fila} font-bold`}><dt>Costo total del mes</dt><dd>{soles(sueldo + essalud)}</dd></div>
        </dl>
      </div>
      <figcaption className="mt-4 text-center text-xs text-[#b9d3c8]">Régimen general, sin otros conceptos. Es un ejemplo educativo, no un cálculo oficial.</figcaption>
    </figure>
  );
}
