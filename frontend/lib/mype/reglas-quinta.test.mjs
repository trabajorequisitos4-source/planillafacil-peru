import test from "node:test";import assert from "node:assert/strict";import {reglaQuintaVersionada,codigosQuinta} from "./reglas-quinta.ts";import {impuestoAnualQuinta} from "./quinta.ts";
const vals=[38500,27500,110000,192500,247500,8,14,17,20,30];
const filas=codigosQuinta.map((codigo,i)=>({codigo,alcance:"GENERAL",estado:"APROBADO",valor:vals[i],id_version:String(i),vigencia_desde:"2026-01-01",vigencia_hasta:"2027-01-01",fuente_url:"https://personas.sunat.gob.pe/trabajador-dependiente/declaracion-pago"}));
const obtener=f=>reglaQuintaVersionada(f,"2026-01-01","2026-12-31");
test("regla anual 2026 reproduce referencia SUNAT y conserva las diez versiones",()=>{const x=obtener(filas);assert.equal(x.versiones.length,10);assert.equal(impuestoAnualQuinta(6000000,550000,x.regla),172000);});
test("sin versión aprobada de año completo, no se calcula",()=>{assert.throws(()=>obtener(filas.slice(1)));assert.throws(()=>obtener([{...filas[0],vigencia_desde:"2026-12-01"},...filas.slice(1)]));assert.throws(()=>obtener([...filas,filas[0]]));});
test("cambio de tasa versionado no requiere cambiar fórmula",()=>{const x=obtener(filas.map(f=>f.codigo==="QUINTA_TASA_1"?{...f,valor:9}:f));assert.equal(impuestoAnualQuinta(6000000,550000,x.regla),193500);});
