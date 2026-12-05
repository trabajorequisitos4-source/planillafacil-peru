import test from 'node:test';
import assert from 'node:assert/strict';
import {simular} from './simulacion.ts';
const base={brutoCentimos:150000,pensionBp:1300,saludBp:900,quintaCentimos:0,otrosDescuentosCentimos:0};
test('ONP hipotético',()=>assert.deepEqual(simular(base),{bruto:150000,pension:19500,salud:13500,quinta:0,otros:0,descuentos:19500,neto:130500,costo:163500}));
test('AFP hipotético',()=>assert.equal(simular({...base,pensionBp:1250}).neto,131250));
test('redondeo',()=>assert.equal(simular({...base,brutoCentimos:10005}).pension,1301));
test('quinta y otros',()=>assert.equal(simular({...base,quintaCentimos:5000,otrosDescuentosCentimos:1000}).neto,124500));
test('rechaza datos inválidos',()=>{for(const e of [{...base,pensionBp:NaN},{...base,brutoCentimos:0},{...base,quintaCentimos:150000},{...base,saludBp:-1},{...base,brutoCentimos:1.5}])assert.throws(()=>simular(e));});
