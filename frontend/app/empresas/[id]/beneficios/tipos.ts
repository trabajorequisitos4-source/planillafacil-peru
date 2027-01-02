import { nombreMes } from "../../../../lib/mensajes-sprint3";
import { fechaPe } from "../../../../lib/mensajes-sprint2";

export const TIPOS: Record<string, string> = { GRATIFICACION: "Gratificación", CTS: "CTS", LIQUIDACION: "Liquidación" };

export function periodoDe(b: { tipo: string; periodo_desde: string; periodo_hasta: string }) {
  if (b.tipo === "LIQUIDACION") return `Cese del ${fechaPe(b.periodo_hasta)}`;
  if (b.tipo === "CTS") return `${nombreMes(b.periodo_desde)} a ${nombreMes(b.periodo_hasta)}`;
  return `${b.periodo_desde.slice(5, 7) === "01" ? "Julio" : "Diciembre"} ${b.periodo_desde.slice(0, 4)}`;
}
