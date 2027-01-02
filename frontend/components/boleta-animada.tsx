"use client";

import { useEffect, useState } from "react";

const PASOS = ["Elige", "Anota", "Revisa", "Entrega"];
const EQUIPO = ["Ana, ventas", "Pedro, almacén", "Lucho, reparto"];
// Ejemplo ficticio: S/ 1,800 + S/ 37.50 de horas extra, con ONP 13 %.
const FILAS = [["Sueldo", "S/ 1,800.00"], ["Horas extra", "+ S/ 37.50"], ["Pensión ONP", "− S/ 238.88"]];

export default function BoletaAnimada() {
  const [paso, setPaso] = useState(0);
  const [pausa, setPausa] = useState(false);

  useEffect(() => {
    if (pausa || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const reloj = window.setTimeout(() => setPaso(p => (p + 1) % PASOS.length), 3000);
    return () => window.clearTimeout(reloj);
  }, [paso, pausa]);

  return (
    <div data-quieta={pausa || undefined} className="mx-auto w-full max-w-md rounded-3xl bg-surface p-6 text-ink shadow-2xl">
      <div className="min-h-[270px]">
        <div key={paso} className="entra">
          {paso === 0 && (
            <>
              <p className="mb-3 text-lg font-extrabold">¿A quién le toca?</p>
              {EQUIPO.map((persona, i) => (
                <p key={persona} className={`entra mb-2 flex items-center gap-3 rounded-2xl border p-3 text-sm font-bold ${i === 0 ? "border-brand bg-brand-soft" : "border-line"}`} style={{ animationDelay: `${i * 0.15}s` }}>
                  <span aria-hidden="true" className="flex h-9 w-9 items-center justify-center rounded-full bg-brand text-white">{persona[0]}</span>
                  {persona}{i === 0 && <span aria-hidden="true" className="ml-auto text-brand">✓</span>}
                </p>
              ))}
            </>
          )}
          {paso === 1 && (
            <>
              <p className="mb-3 text-lg font-extrabold">¿Qué pasó este mes?</p>
              <div className="rounded-2xl border border-brand bg-brand-soft p-5">
                <p className="font-bold">Horas extra</p>
                <p className="text-sm text-muted">Ana se quedó 2 tardes</p>
                <p className="salta mt-4 text-5xl font-extrabold text-brand">4 <span className="text-base">horas</span></p>
                <p className="mt-2 text-sm font-bold">S/ 37.50 a su favor</p>
              </div>
            </>
          )}
          {paso === 2 && (
            <>
              <p className="mb-3 text-lg font-extrabold">Revisa la cuenta</p>
              {FILAS.map(([k, v], i) => (
                <p key={k} className="entra flex justify-between border-b border-line py-3 text-sm" style={{ animationDelay: `${i * 0.35}s` }}><span>{k}</span><strong>{v}</strong></p>
              ))}
              <p className="entra mt-4 text-3xl font-extrabold text-brand [animation-delay:1.1s]">S/ 1,598.62</p>
            </>
          )}
          {paso === 3 && (
            <div className="boleta-sale rounded-t-xl bg-brand-soft p-5">
              <p className="font-extrabold">Boleta de práctica</p>
              <p className="text-xs text-muted">Ana, ventas</p>
              {FILAS.map(([k, v]) => <p key={k} className="flex justify-between border-b border-line py-2 text-sm"><span>{k}</span><span>{v}</span></p>)}
              <p className="mt-3 text-3xl font-extrabold">S/ 1,598.62</p>
            </div>
          )}
        </div>
      </div>
      <div className="mt-4 flex items-end gap-2">
        {PASOS.map((nombre, i) => (
          <button key={nombre} type="button" onClick={() => { setPaso(i); setPausa(true); }} aria-current={paso === i ? "step" : undefined} className="flex-1 text-left text-xs font-semibold">
            <span aria-hidden="true" className="mb-2 block h-1 overflow-hidden rounded-full bg-line">
              {i < paso && <span className="block h-full bg-brand" />}
              {i === paso && <span key={`${paso}-${pausa}`} className={`block h-full bg-brand ${pausa ? "" : "avance [animation-duration:3s]"}`} />}
            </span>
            <span className={paso === i ? "text-brand" : "text-muted"}>{nombre}</span>
          </button>
        ))}
        <button type="button" onClick={() => setPausa(p => !p)} aria-label={pausa ? "Reproducir el ejemplo" : "Pausar el ejemplo"} className="h-11 w-11 shrink-0 rounded-full border border-line font-bold">{pausa ? "▶" : "Ⅱ"}</button>
      </div>
    </div>
  );
}
