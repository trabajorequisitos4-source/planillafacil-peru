"use client";

import { useSyncExternalStore } from "react";

// Fechas límite de CTS y gratificaciones, como [mes, día].
const HITOS: [number, number, string][] = [[5, 15, "Depósito de CTS"], [7, 15, "Gratificación de julio"], [11, 15, "Depósito de CTS"], [12, 15, "Gratificación de diciembre"]];
const hoyLima = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Lima" }).format(new Date());
const sinCambios = () => () => {};

export default function ProximoVencimiento() {
  // La fecha solo se conoce en el navegador; en el servidor queda vacía.
  const hoy = useSyncExternalStore(sinCambios, hoyLima, () => "");
  if (!hoy) return <p className="mt-6 min-h-[60px]" />;
  const t = Date.parse(hoy);
  const anio = Number(hoy.slice(0, 4));
  const [fecha, nombre] = [anio, anio + 1].flatMap(a => HITOS.map(([m, d, n]) => [Date.UTC(a, m - 1, d), n] as const)).find(([f]) => f >= t)!;
  const dias = Math.round((fecha - t) / 86400000);
  return (
    <p className="mt-6 inline-flex min-h-[60px] flex-wrap items-center gap-3 rounded-2xl bg-brand-soft px-5 py-3 font-bold">
      <span className="text-3xl font-extrabold text-brand">{dias}</span>
      {dias === 1 ? "día" : "días"} para: {nombre}
    </p>
  );
}
