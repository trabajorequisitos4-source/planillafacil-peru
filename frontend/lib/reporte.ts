import { armarPdf, textoPdf, importe } from "./boleta-pdf.ts";

export type FilaCosto = { trabajador: string; ingresos: number; descuentos: number; neto: number; aportes: number };
const COLUMNAS = ["Trabajador", "Ingresos", "Descuentos", "Neto", "Aportes empleador", "Costo total"];
const valores = (f: FilaCosto) => [f.ingresos, f.descuentos, f.neto, f.aportes, f.ingresos + f.aportes].map(n => Math.round(n * 100) / 100);

export const totales = (filas: FilaCosto[]): FilaCosto => filas.reduce((t, f) => ({
  trabajador: "TOTAL", ingresos: t.ingresos + f.ingresos, descuentos: t.descuentos + f.descuentos, neto: t.neto + f.neto, aportes: t.aportes + f.aportes,
}), { trabajador: "TOTAL", ingresos: 0, descuentos: 0, neto: 0, aportes: 0 });

export function pdfReporte(titulo: string, empresa: string, filas: FilaCosto[]): Uint8Array<ArrayBuffer> {
  const todas = [...filas, totales(filas)];
  const paginas: string[][] = [];
  const x = [40, 210, 275, 345, 405, 495];
  for (let i = 0; i < todas.length; i += 40) {
    const ops = [textoPdf(titulo, 40, 800, 14, true), textoPdf(empresa, 40, 782)];
    ["Trabajador", "Ingresos", "Descuentos", "Neto", "Aportes", "Costo total"].forEach((c, j) => ops.push(textoPdf(c, x[j], 755, 9, true)));
    todas.slice(i, i + 40).forEach((f, k) => {
      const y = 738 - k * 16;
      const total = f.trabajador === "TOTAL";
      ops.push(textoPdf(f.trabajador.slice(0, 32), x[0], y, 9, total));
      valores(f).forEach((v, j) => ops.push(textoPdf(importe(v), x[j + 1], y, 9, total)));
    });
    paginas.push(ops);
  }
  return armarPdf(paginas);
}

// Libro de Excel de una hoja: un ZIP sin compresión con el XML mínimo.
const xml = (t: string) => t.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const TABLA = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc32 = (d: Uint8Array) => { let c = 0xffffffff; for (const b of d) c = TABLA[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

function zip(archivos: [string, string][]): Uint8Array<ArrayBuffer> {
  const cod = new TextEncoder();
  const partes: number[] = [], central: number[] = [];
  const u16 = (a: number[], n: number) => a.push(n & 255, (n >>> 8) & 255);
  const u32 = (a: number[], n: number) => { u16(a, n & 0xffff); u16(a, n >>> 16); };
  for (const [nombre, contenido] of archivos) {
    const n = cod.encode(nombre), d = cod.encode(contenido), crc = crc32(d), inicio = partes.length;
    const comun = (a: number[]) => { u16(a, 20); u16(a, 0); u16(a, 0); u16(a, 0); u16(a, 0x21); u32(a, crc); u32(a, d.length); u32(a, d.length); u16(a, n.length); u16(a, 0); };
    u32(partes, 0x04034b50); comun(partes); for (const b of n) partes.push(b); for (const b of d) partes.push(b);
    u32(central, 0x02014b50); u16(central, 20); comun(central); u16(central, 0); u16(central, 0); u16(central, 0); u32(central, 0); u32(central, inicio);
    for (const b of n) central.push(b);
  }
  const fin: number[] = [];
  u32(fin, 0x06054b50); u16(fin, 0); u16(fin, 0); u16(fin, archivos.length); u16(fin, archivos.length); u32(fin, central.length); u32(fin, partes.length); u16(fin, 0);
  return Uint8Array.from([...partes, ...central, ...fin]);
}

export function xlsxReporte(filas: FilaCosto[]): Uint8Array<ArrayBuffer> {
  // Los textos van como "inlineStr", así Excel nunca los interpreta como fórmulas.
  const celda = (v: string | number) => typeof v === "number" ? `<c><v>${v}</v></c>` : `<c t="inlineStr"><is><t>${xml(v)}</t></is></c>`;
  const hoja = [COLUMNAS, ...[...filas, totales(filas)].map(f => [f.trabajador, ...valores(f)])]
    .map(fila => `<row>${fila.map(celda).join("")}</row>`).join("");
  const cab = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const paquete = "http://schemas.openxmlformats.org/package/2006";
  const principal = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const tipo = "application/vnd.openxmlformats-officedocument.spreadsheetml";
  return zip([
    ["[Content_Types].xml", `${cab}<Types xmlns="${paquete}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${tipo}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${tipo}.worksheet+xml"/></Types>`],
    ["_rels/.rels", `${cab}<Relationships xmlns="${paquete}/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ["xl/workbook.xml", `${cab}<workbook xmlns="${principal}" xmlns:r="${rel}"><sheets><sheet name="Planilla" sheetId="1" r:id="rId1"/></sheets></workbook>`],
    ["xl/_rels/workbook.xml.rels", `${cab}<Relationships xmlns="${paquete}/relationships"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`],
    ["xl/worksheets/sheet1.xml", `${cab}<worksheet xmlns="${principal}"><cols><col min="1" max="1" width="32" customWidth="1"/><col min="2" max="6" width="18" customWidth="1"/></cols><sheetData>${hoja}</sheetData></worksheet>`],
  ]);
}
