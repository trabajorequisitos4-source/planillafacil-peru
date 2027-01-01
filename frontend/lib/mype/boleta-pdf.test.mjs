import assert from "node:assert/strict";
import test from "node:test";
import { pdfBoleta } from "../boleta-pdf.ts";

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
