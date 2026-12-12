import test from "node:test";
import assert from "node:assert/strict";
import {parametroVigente,seleccionarParametroVigente} from "./parametros.ts";
const p={codigo:"ONP_TASA",alcance:"GENERAL",estado:"APROBADO",valor:"13.000000",vigencia_desde:"2026-12-01",vigencia_hasta:"2027-01-01",fuente_url:"https://orientacion.sunat.gob.pe/08-tasa-y-calculo-del-aporte-al-snp-onp"};
const v=filas=>parametroVigente(filas,"ONP_TASA","GENERAL","2026-12-01","2026-12-31");
test("vigencia completa y numeric",()=>assert.equal(v([p]),13));
test("rechaza pendientes, periodos vencidos, parciales y ambiguos",()=>{for(const x of [[],[{...p,estado:"PENDIENTE"}],[{...p,vigencia_hasta:"2026-12-15"}],[{...p,vigencia_desde:"2026-11-01",vigencia_hasta:"2026-12-01"}],[p,p]])assert.throws(()=>v(x));});
test("rechaza fuentes y valores inválidos",()=>{for(const x of [{...p,valor:""},{...p,valor:-1},{...p,fuente_url:null}])assert.throws(()=>v([x]));});

test("devuelve exactamente la versión aprobada utilizada para calcular",()=>{
 const aprobada={...p,id_version:"aprobada"};
 const pendiente={...p,id_version:"pendiente",estado:"PENDIENTE",valor:"99"};
 const otroAlcance={...p,id_version:"otro",alcance:"AFP"};
 const r=seleccionarParametroVigente([pendiente,otroAlcance,aprobada],"ONP_TASA","GENERAL","2026-12-01","2026-12-31");
 assert.equal(r.parametro.id_version,"aprobada");assert.equal(r.valor,13);
});
test("rechaza valores nulos o booleanos y fuentes HTTPS malformadas",()=>{
 for(const x of [{...p,valor:null},{...p,valor:true},{...p,fuente_url:"https://"},{...p,fuente_url:"https://user:pass@example.com"},{...p,fuente_url:"http://example.com"}])assert.throws(()=>v([x]));
});
