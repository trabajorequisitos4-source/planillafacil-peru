import test from "node:test";
import assert from "node:assert/strict";
import {beneficios} from "./beneficios.ts";
const base={baseCTS:180000,baseGratificacion:180000,baseVacaciones:180000,mesesCTS:6,diasCTS:0,mesesGratificacion:6,diasVacacionesPendientes:15,factorCTS:0.5,factorGratificacion:0.5,bonificacionBp:900};
test("pequeña: bases hipotéticas",()=>assert.deepEqual(beneficios(base),{cts:45000,gratificacion:90000,bonificacion:8100,vacaciones:90000,total:233100}));
test("micro sin CTS ni gratificación en escenario especial",()=>assert.equal(beneficios({...base,factorCTS:0,factorGratificacion:0}).total,90000));
test("rechaza periodos inválidos",()=>assert.throws(()=>beneficios({...base,mesesCTS:7})));
