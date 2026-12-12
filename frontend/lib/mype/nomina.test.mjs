import test from "node:test";import assert from "node:assert/strict";import {nomina} from "./nomina.ts";
const e={periodo:"2026-12",regimen:"PEQUENA_REMYPE",remypeValidado:true,derechosRevisados:true,sueldo:180000,rmv:123000,jornadaMinutos:480,mesCompleto:true,asistenciaRevisada:true,dias:[],feriadosSinDescanso:0,extra1Bp:2500,extra2Bp:3500,asignacionFamiliar:0,otrasRemuneraciones:0,pension:{sistema:"ONP",tasa:1300},salud:"ESSALUD",essaludBp:900,sisAporte:0,tributacion:{mes:12,uit:550000,proyeccionOrdinaria:2340000,extraordinarioMes:0,retencionesPrevias:Array(11).fill(0)},otrosDescuentos:0};
test("nómina base",()=>{const r=nomina(e);assert.equal(r.neto,156600);assert.equal(r.salud,16200);assert.equal(r.costo,196200);});
test("3 horas extra diarias",()=>assert.equal(nomina({...e,dias:[{fecha:"2026-12-03",extraMin:180,tardanzaMin:0}]}).horasExtra,2888));
test("feriado sin descanso",()=>assert.equal(nomina({...e,feriadosSinDescanso:1}).feriados,12000));
test("tardanza",()=>assert.equal(nomina({...e,dias:[{fecha:"2026-12-03",extraMin:0,tardanzaMin:60}]}).descuentoTardanza,750));
test("RMV como piso EsSalud",()=>assert.equal(nomina({...e,sueldo:123000,dias:[{fecha:"2026-12-03",extraMin:0,tardanzaMin:480}]}).salud,11070));
test("SIS separado",()=>assert.equal(nomina({...e,regimen:"MICRO_REMYPE",salud:"SIS",sisAporte:1500}).salud,1500));
test("bloqueos",()=>{for(const x of [{...e,remypeValidado:false},{...e,mesCompleto:false},{...e,asistenciaRevisada:false},{...e,derechosRevisados:false},{...e,sueldo:60000},{...e,tributacion:{...e.tributacion,retencionesPrevias:[]}}])assert.throws(()=>nomina(x));});
for(const n of [100,500,1000])test("carga aritmética "+n,()=>{let neto=0;for(let i=0;i<n;i++)neto+=nomina(e).neto;assert.equal(neto,n*156600);});

test("rechaza fechas inexistentes y fuera del período, incluso del año anterior",()=>{
 for(const fecha of ["2026-12-00","2026-12-32","2026-11-30","2025-12-03","2027-12-03"]){
   assert.throws(()=>nomina({...e,dias:[{fecha,extraMin:30,tardanzaMin:0}]}),/Incidencia inválida/);
 }
 assert.throws(()=>nomina({...e,periodo:"2026-02",tributacion:{...e.tributacion,mes:2},dias:[{fecha:"2026-02-30",extraMin:10,tardanzaMin:0}]}),/Incidencia inválida/);
 assert.throws(()=>nomina({...e,periodo:"2025-12",dias:[{fecha:"2026-12-03",extraMin:10,tardanzaMin:0}]}),/Incidencia inválida/);
});
test("rechaza inconsistencias entre periodo fiscal y mes tributario",()=>{
 assert.throws(()=>nomina({...e,periodo:"2026-00"}),/Periodo/);
 assert.throws(()=>nomina({...e,periodo:"2026-11"}),/Periodo/);
 assert.throws(()=>nomina({...e,periodo:"2028-02",tributacion:{...e.tributacion,mes:2},dias:[{fecha:"2028-02-29",extraMin:30,tardanzaMin:0}]}),/Historial tributario incompleto/);
});

test("tasa EsSalud modificable en escenario aprobado",()=>assert.equal(nomina({...e,essaludBp:1000}).salud,18000));
