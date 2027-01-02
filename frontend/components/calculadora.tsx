"use client";

import { useState } from "react";

const soles = (n: number) => `S/ ${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const redondo = (n: number) => Math.round(n * 100) / 100;

// SBS, mes de devengue 2027-01: comisión sobre flujo (%). Seguro 1.12 % y fondo 10 %.
const AFP = { Habitat: 1.47, Integra: 1.55, Prima: 1.6, Profuturo: 1.69 };
const RMV = 1230;

// Ejemplo educativo de régimen general; no incluye quinta categoría ni otros conceptos.
export default function Calculadora() {
  const [texto, setTexto] = useState("1800");
  const [sistema, setSistema] = useState<"ONP" | "AFP">("ONP");
  const [afp, setAfp] = useState<keyof typeof AFP>("Integra");
  const [comision, setComision] = useState(false);
  const [hijos, setHijos] = useState(false);

  const sueldo = Number(texto);
  const valido = sueldo >= RMV && sueldo <= 10000;
  const bruto = valido ? sueldo + (hijos ? 123 : 0) : 0;
  const parte = (tasa: number) => redondo((bruto * tasa) / 100);
  const descuentos: [string, number][] = sistema === "ONP"
    ? [["Pensión ONP (13 %)", parte(13)]]
    : [["Fondo de pensiones (10 %)", parte(10)], ["Seguro de la AFP (1.12 %)", parte(1.12)], ...(comision ? [[`Comisión AFP (${AFP[afp]} %)`, parte(AFP[afp])] as [string, number]] : [])];
  const neto = redondo(bruto - descuentos.reduce((t, [, v]) => t + v, 0));
  const essalud = parte(9);

  const opcion = (activa: boolean) => `rounded-xl border px-4 py-3 text-sm font-bold transition ${activa ? "border-brand bg-brand text-white" : "border-line bg-surface hover:border-brand"}`;

  return (
    <div className="grid gap-8 rounded-3xl border border-line bg-surface p-6 shadow-[0_18px_55px_rgba(74,85,219,.12)] md:grid-cols-2 sm:p-8">
      <div className="space-y-6">
        <label className="block text-sm font-bold">Sueldo mensual (S/)
          <input type="number" inputMode="decimal" min={RMV} max={10000} value={texto} onChange={e => setTexto(e.target.value)} aria-describedby="ayuda-sueldo" aria-invalid={!valido} className="mt-2 w-full rounded-xl border border-line p-3" />
          <span id="ayuda-sueldo" className={`mt-1 block text-xs font-normal ${valido ? "text-muted" : "text-red-700"}`}>Antes de descuentos, entre S/ 1,230 y S/ 10,000.</span>
        </label>
        <fieldset>
          <legend className="mb-2 text-sm font-bold">¿Dónde aporta para su pensión?</legend>
          <div className="grid grid-cols-2 gap-2">
            {(["ONP", "AFP"] as const).map(s => <button key={s} type="button" aria-pressed={sistema === s} onClick={() => setSistema(s)} className={opcion(sistema === s)}>{s}</button>)}
          </div>
        </fieldset>
        {sistema === "AFP" && (
          <div className="entra space-y-3">
            <label className="block text-sm font-bold">¿Cuál AFP?
              <select value={afp} onChange={e => setAfp(e.target.value as keyof typeof AFP)} className="mt-2 w-full rounded-xl border border-line p-3">
                {Object.keys(AFP).map(n => <option key={n}>{n}</option>)}
              </select>
            </label>
            <label className="flex items-center gap-3 text-sm"><input type="checkbox" checked={comision} onChange={e => setComision(e.target.checked)} />La AFP cobra comisión del sueldo</label>
          </div>
        )}
        <label className="flex items-center gap-3 text-sm font-bold"><input type="checkbox" role="switch" checked={hijos} onChange={e => setHijos(e.target.checked)} />Tiene hijos menores de 18 (suma S/ 123.00)</label>
      </div>
      <div aria-live="polite">
        <p className="text-sm text-muted">El trabajador recibe</p>
        <p key={neto} className="salta text-5xl font-extrabold text-brand">{soles(neto)}</p>
        <div aria-hidden="true" className="mt-4 h-3 overflow-hidden rounded-full bg-line">
          <div className="h-full bg-brand transition-[width] duration-500" style={{ width: `${bruto ? (neto / bruto) * 100 : 0}%` }} />
        </div>
        <dl className="mt-4 divide-y divide-line text-sm">
          <div className="flex justify-between py-3"><dt>Total que gana</dt><dd className="font-bold">{soles(bruto)}</dd></div>
          {descuentos.map(([k, v]) => <div key={k} className="flex justify-between py-3"><dt>{k}</dt><dd className="font-bold">− {soles(v)}</dd></div>)}
          <div className="flex justify-between py-3"><dt className="font-bold">Costo para la empresa<span className="block text-xs font-normal text-muted">Incluye EsSalud: {soles(essalud)}</span></dt><dd className="font-bold">{soles(bruto + essalud)}</dd></div>
        </dl>
        <p className="mt-2 text-xs text-muted">Cálculo referencial con valores de enero de 2027. Consulta a tu contador.</p>
      </div>
    </div>
  );
}
