"use client";

import { useState, useSyncExternalStore } from "react";

// Periodo diciembre 2026. Fechas tomadas de publicaciones no oficiales: confirmar en SUNAT.
const FECHAS: [string, number][] = [["0", 18], ["1", 19], ["2 o 3", 20], ["4 o 5", 21], ["6 o 7", 22], ["8 o 9", 25]];
const hoyLima = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Lima" }).format(new Date());
const sinCambios = () => () => {};

export default function ProximoVencimiento() {
  const [grupo, setGrupo] = useState(0);
  // La fecha actual solo se conoce en el navegador.
  const hoy = useSyncExternalStore(sinCambios, hoyLima, () => "");
  const dia = FECHAS[grupo][1];
  const faltan = hoy ? Math.round((Date.UTC(2027, 0, dia) - Date.parse(hoy)) / 86400000) : null;

  return (
    <div className="rounded-3xl border border-line bg-surface p-6">
      <h2 className="text-xl font-extrabold">Próximo vencimiento</h2>
      <p className="mt-1 text-sm text-muted">Tu declaración mensual a SUNAT.</p>
      <fieldset className="mt-4">
        <legend className="mb-2 text-sm font-bold">¿En qué número termina tu RUC?</legend>
        <div className="grid grid-cols-3 gap-2">
          {FECHAS.map(([texto], i) => (
            <button key={texto} type="button" aria-pressed={grupo === i} onClick={() => setGrupo(i)} className={`rounded-xl border px-3 py-2 text-sm font-bold transition ${grupo === i ? "border-brand bg-brand text-white" : "border-line hover:border-brand"}`}>{texto}</button>
          ))}
        </div>
      </fieldset>
      <div aria-live="polite" className="mt-4 min-h-[88px]">
        <p key={dia} className="salta text-4xl font-extrabold text-brand">{dia}/01/2027</p>
        {faltan !== null && <p className="text-sm font-bold">{faltan > 1 ? `Faltan ${faltan} días` : faltan === 1 ? "Falta 1 día" : faltan === 0 ? "Vence hoy" : "Ya venció"}</p>}
        <p className="text-xs text-muted">Corresponde a diciembre de 2026.</p>
      </div>
      <p className="mt-3 text-xs text-muted">No pedimos tu RUC. Fecha referencial: <a href="https://www.sunat.gob.pe" target="_blank" rel="noreferrer" className="underline">confírmala en SUNAT</a>.</p>
    </div>
  );
}
