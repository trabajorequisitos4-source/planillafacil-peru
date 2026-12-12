import test from "node:test";
import assert from "node:assert/strict";
import { limitesMes, seleccionarVigencia } from "./periodo.ts";
test("febrero bisiesto y no bisiesto",()=>{assert.equal(limitesMes("2028-02").fin,"2028-02-29");assert.equal(limitesMes("2027-02").fin,"2027-02-28");});
test("periodos invalidos",()=>{for(const p of ["2026-13","0000-01","2026-1",""])assert.equal(limitesMes(p),null);});
test("vigencia completa",()=>{const h={vigente_desde:"2026-01-01",vigente_hasta:null};assert.equal(seleccionarVigencia([h],"2026-12-01","2026-12-31"),h);});
test("vigencia parcial, ausente y superpuesta",()=>{const h={vigente_desde:"2026-12-15",vigente_hasta:null};const a={vigente_desde:"2026-01-01",vigente_hasta:null};for(const lista of [[h],[],[a,h]])assert.equal(seleccionarVigencia(lista,"2026-12-01","2026-12-31"),null);});

test("fin exclusivo del historial",()=>{const h={vigente_desde:"2026-11-01",vigente_hasta:"2026-12-01"};const a={vigente_desde:"2026-12-01",vigente_hasta:"2027-01-01"};assert.equal(seleccionarVigencia([h,a],"2026-12-01","2026-12-31"),a);assert.equal(seleccionarVigencia([{...a,vigente_hasta:"2026-12-31"}],"2026-12-01","2026-12-31"),null);});
