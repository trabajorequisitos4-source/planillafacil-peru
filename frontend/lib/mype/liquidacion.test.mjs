import test from "node:test";
import assert from "node:assert/strict";
import {liquidar} from "./liquidacion.ts";
const base={regimen:"PEQUENA_REMYPE",mesServicioCompleto:true,jornadaMinimaValidada:true,baseCTS:180000,baseGrati:180000,baseVac:180000,mesesCTS:6,diasCTS:0,mesesGrati:6,mesesVacTruncas:6,diasVacTruncas:0,diasVacPendientes:15,saldoTopeCTS:540000,salud:"ESSALUD",sueldoPendiente:0,otrosHaberes:0,descuentos:0};
test("pequeña",()=>{const r=liquidar(base);assert.equal(r.cts,45000);assert.equal(r.gratificacion,90000);assert.equal(r.vacacionesTruncas,45000);assert.equal(r.neto,278100);});
test("micro",()=>{const r=liquidar({...base,regimen:"MICRO_REMYPE",salud:"SIS"});assert.equal(r.cts,0);assert.equal(r.gratificacion,0);assert.equal(r.neto,135000);});
test("general preserva derechos",()=>{const r=liquidar({...base,regimen:"GENERAL_728"});assert.equal(r.cts,90000);assert.equal(r.gratificacion,180000);assert.equal(r.vacacionesTruncas,90000);});
test("tope",()=>assert.equal(liquidar({...base,saldoTopeCTS:1000}).cts,1000));
test("EPS",()=>assert.equal(liquidar({...base,salud:"EPS"}).bonificacion,6075));
test("validaciones",()=>{for(const e of [{...base,mesesCTS:7},{...base,descuentos:9999999},{...base,salud:"SIS"},{...base,baseCTS:-1}])assert.throws(()=>liquidar(e));});

test("cese a los 15 días conserva solo sueldos pendientes",()=>{const r=liquidar({...base,mesServicioCompleto:false,mesesCTS:0,diasCTS:15,mesesGrati:0,mesesVacTruncas:0,diasVacTruncas:15,diasVacPendientes:0,sueldoPendiente:90000});assert.equal(r.cts,0);assert.equal(r.vacacionesTruncas,0);assert.equal(r.neto,90000);});
test("bloquea jornada no validada y saldos incoherentes",()=>{assert.throws(()=>liquidar({...base,jornadaMinimaValidada:false}));assert.throws(()=>liquidar({...base,mesServicioCompleto:false}));});
