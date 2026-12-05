import test from "node:test";
import assert from "node:assert/strict";
import {calcularPension} from "./pension.ts";
test("ONP",()=>assert.equal(calcularPension({bruto:150000,sistema:"ONP",tasa:1300}).total,19500));
const afp={bruto:200000,sistema:"AFP",aporte:1000,comisionFlujo:150,prima:125,topeSeguro:100000};
test("AFP con tope hipotético",()=>assert.deepEqual(calcularPension(afp),{aporte:20000,comision:3000,seguro:1250,total:24250}));
test("AFP sin comisión sobre flujo",()=>assert.equal(calcularPension({...afp,comisionFlujo:0}).total,21250));
test("rechaza parámetros inválidos",()=>{for(const e of [{...afp,topeSeguro:0},{...afp,prima:-1},{...afp,aporte:10001},{...afp,bruto:NaN}])assert.throws(()=>calcularPension(e));});
