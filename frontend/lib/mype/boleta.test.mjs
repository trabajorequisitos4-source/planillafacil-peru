import test from "node:test";
import assert from "node:assert/strict";
import {boletaPDF} from "./boleta.ts";
const b={periodo:"2026-12",trabajador:"Ejemplo (Ana)",empresa:"Empresa ficticia",bruto:150000,pension:19500,quinta:0,otros:0,salud:13500};
test("PDF con neto y referencias válidas",()=>{const s=new TextDecoder().decode(boletaPDF(b));assert.ok(s.startsWith("%PDF-1.4"));assert.ok(s.includes("Neto estimado: S/ 1305.00"));const pos=Number(s.match(/startxref\n(\d+)/)[1]);assert.equal(s.slice(pos,pos+4),"xref");assert.ok(s.includes("NO VALIDA COMO COMPROBANTE OFICIAL"));});
test("rechaza descuentos superiores al bruto",()=>assert.throws(()=>boletaPDF({...b,pension:200000})));
