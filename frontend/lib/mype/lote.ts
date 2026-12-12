import { simular, type Entrada } from "./simulacion.ts";
export type Fila = Entrada & { id: string };
export function simularLote(filas: Fila[]) {
 if (!filas.length || filas.length > 100) throw new Error("Ingrese entre 1 y 100 trabajadores");
 const ids = new Set<string>();
 const resultados = filas.map(f => {
   if (!f.id.trim() || ids.has(f.id)) throw new Error("Identificador vacío o duplicado");
   ids.add(f.id);
   return {id:f.id,...simular(f)};
 });
 const totales = resultados.reduce((a,r)=>({bruto:a.bruto+r.bruto,pension:a.pension+r.pension,salud:a.salud+r.salud,quinta:a.quinta+r.quinta,otros:a.otros+r.otros,descuentos:a.descuentos+r.descuentos,neto:a.neto+r.neto,costo:a.costo+r.costo}),{bruto:0,pension:0,salud:0,quinta:0,otros:0,descuentos:0,neto:0,costo:0});
 return {resultados,totales};
}
