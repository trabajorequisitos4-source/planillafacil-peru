import test from "node:test";import assert from "node:assert/strict";import {quinta,impuestoAnualQuinta,proyectarQuinta} from "./quinta.ts";
const uit=550000;
test("7 UIT sin impuesto",()=>assert.equal(impuestoAnualQuinta(3850000,uit),0));
test("60 mil anuales",()=>assert.equal(impuestoAnualQuinta(6000000,uit),172000));
test("tramos acumulados",()=>assert.equal(impuestoAnualQuinta(14850000,uit),1375000));
test("diciembre regulariza",()=>assert.equal(quinta({mes:12,uit,proyeccionOrdinaria:6000000,extraordinarioMes:0,retencionesPrevias:[150000,...Array(10).fill(0)]}).retencion,22000));
test("diciembre devuelve exceso como dato separado",()=>assert.equal(quinta({mes:12,uit,proyeccionOrdinaria:6000000,extraordinarioMes:0,retencionesPrevias:[200000,...Array(10).fill(0)]}).exceso,28000));
test("abril divide saldo en nueve",()=>assert.equal(quinta({mes:4,uit,proyeccionOrdinaria:6000000,extraordinarioMes:0,retencionesPrevias:[10000,10000,10000]}).retencion,15778));
test("falta historial bloquea",()=>assert.throws(()=>quinta({mes:12,uit,proyeccionOrdinaria:6000000,extraordinarioMes:0,retencionesPrevias:[]})));
test("extraordinario aumenta retención",()=>assert.equal(quinta({mes:1,uit,proyeccionOrdinaria:3850000,extraordinarioMes:100000,retencionesPrevias:[]}).retencion,8000));

test("proyección automática enero",()=>assert.equal(proyectarQuinta({mes:1,uit,ingresosPrevios:0,gratificacionesRestantes:1200000,extrasYaPagadosMes:0,retencionesPrevias:[],retenidoEsteMes:0},500000,500000).retencion,25333));
test("diciembre descuenta retención ya realizada ese mes",()=>assert.equal(proyectarQuinta({mes:12,uit,ingresosPrevios:5500000,gratificacionesRestantes:0,extrasYaPagadosMes:0,retencionesPrevias:[150000,...Array(10).fill(0)],retenidoEsteMes:10000},500000,500000).retencion,12000));

test("escala configurable rechaza límites superpuestos o tasas fuera de rango",()=>{for(const regla of [{deduccion:0,topes:[100,100],tasasBp:[1,2,3]},{deduccion:0,topes:[100],tasasBp:[1,10001]}])assert.throws(()=>impuestoAnualQuinta(100000,uit,regla));});
