export const OBLIGACIONES: Record<string, string> = {
  PAGO_AFP: "Pago de AFP", PLAME: "Declaración PLAME", CTS: "Depósito de CTS", GRATIFICACION: "Pago de gratificación", OTRO: "Otra obligación",
};

export const hoyLima = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Lima" }).format(new Date());

// Días de lunes a viernes entre hoy y el vencimiento (negativo si ya venció). No descuenta feriados.
export function diasHabiles(desde: string, hasta: string): number {
  const a = Date.parse(`${desde}T00:00:00Z`), b = Date.parse(`${hasta}T00:00:00Z`);
  const signo = b >= a ? 1 : -1;
  let n = 0;
  for (let d = Math.min(a, b) + 86400000; d <= Math.max(a, b); d += 86400000) {
    const dia = new Date(d).getUTCDay();
    if (dia !== 0 && dia !== 6) n++;
  }
  return signo * n;
}
