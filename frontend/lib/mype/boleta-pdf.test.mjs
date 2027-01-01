import assert from "node:assert/strict";
import test from "node:test";
import { pdfBoleta } from "../boleta-pdf.ts";
import { xlsxReporte, pdfReporte } from "../reporte.ts";
import { diasHabiles } from "../alertas.ts";
import fs from "node:fs";

const c = { empresa: "Bodega (Ñandú) E.I.R.L.", ruc: "20600000001", periodo: "2026-11-01", trabajador: "José Ramos", documento: "DNI 42345678",
  cargo: "", regimen: "PEQUENA_REMYPE", fecha_ingreso: "2023-05-01", pension: "ONP", dias: 30, ingresos: 1330, descuentos: 172.9, neto: 1157.1,
  aportes_empleador: 119.7, nota: "", lineas: [{ codigo: "0121", concepto: "Remuneración básica", tipo: "INGRESO", monto: 1230 }] };

test("el PDF tiene posiciones xref correctas y escapa los paréntesis", () => {
  const pdf = Buffer.from(pdfBoleta(c, "a".repeat(64))).toString("latin1");
  assert.ok(pdf.startsWith("%PDF-1.4") && pdf.endsWith("%%EOF"));
  assert.ok(pdf.includes("Bodega \\(Ñandú\\) E.I.R.L."));
  const xref = Number(pdf.match(/startxref\n(\d+)/)[1]);
  assert.equal(pdf.slice(xref, xref + 4), "xref");
  [...pdf.slice(xref).matchAll(/^(\d{10}) 00000 n/gm)].forEach((m, i) => assert.ok(pdf.slice(Number(m[1])).startsWith(`${i + 1} 0 obj`)));
});

test("reporte en Excel y PDF, y días hábiles", () => {
  const filas = Array.from({ length: 45 }, (_, i) => ({ trabajador: `=Persona ${i}`, ingresos: 1000, descuentos: 130, neto: 870, aportes: 90 }));
  const libro = xlsxReporte(filas);
  assert.equal(Buffer.from(libro.subarray(0, 2)).toString(), "PK");
  assert.ok(Buffer.from(libro).includes("<v>49050</v>"));
  if (process.env.MUESTRA) fs.writeFileSync(process.env.MUESTRA, libro);
  assert.match(Buffer.from(pdfReporte("Reporte", "Bodega", filas)).toString("latin1"), /\/Count 2/);
  assert.equal(diasHabiles("2027-01-01", "2027-01-08"), 5);
  assert.equal(diasHabiles("2027-01-08", "2027-01-01"), -5);
  assert.equal(diasHabiles("2027-01-02", "2027-01-03"), 0);
});
