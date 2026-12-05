// Pure helpers: no database writes and no assumed legal rates.
export type Vigencia = { vigente_desde: string; vigente_hasta: string | null };
export function limitesMes(periodo: string) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(periodo) || periodo.slice(0,4) === "0000") return null;
  const [y,m] = periodo.split("-").map(Number);
  const leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
  const days = [31,leap?29:28,31,30,31,30,31,31,30,31,30,31][m-1];
  return { inicio: periodo+"-01", fin: periodo+"-"+days };
}
export function seleccionarVigencia<T extends Vigencia>(historial: T[], inicio: string, fin: string) {
  const coinciden = historial.filter(h => h.vigente_desde <= fin && (!h.vigente_hasta || h.vigente_hasta >= inicio));
  if (coinciden.length !== 1) return null;
  const h = coinciden[0];
  return h.vigente_desde <= inicio && (!h.vigente_hasta || h.vigente_hasta >= fin) ? h : null;
}
