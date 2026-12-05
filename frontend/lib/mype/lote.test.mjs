import test from "node:test";
import assert from "node:assert/strict";
import {simularLote} from "./lote.ts";
const fila={id:"1",brutoCentimos:150000,pensionBp:1300,saludBp:900,quintaCentimos:0,otrosDescuentosCentimos:0};
test("dos trabajadores",()=>{const r=simularLote([fila,{...fila,id:"2",pensionBp:1250}]);assert.equal(r.totales.neto,261750);assert.equal(r.totales.costo,327000);assert.equal(r.totales.bruto-r.totales.descuentos,r.totales.neto);});
test("duplicados",()=>assert.throws(()=>simularLote([fila,fila])));
test("lote vacío o demasiado grande",()=>{assert.throws(()=>simularLote([]));assert.throws(()=>simularLote(Array.from({length:101},(_,i)=>({...fila,id:String(i)}))));});
test("fila inválida bloquea todo el lote",()=>assert.throws(()=>simularLote([fila,{...fila,id:"2",pensionBp:-1}])));
