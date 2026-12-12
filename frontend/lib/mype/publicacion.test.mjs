import test from "node:test";
import assert from "node:assert/strict";
import {pilotoDisponible} from "./publicacion.ts";

test("el piloto permanece bloqueado por defecto en todos los entornos",()=>{
 for(const env of ["production","preview","development",undefined,"staging",""]){
  for(const node of ["production","development","test",undefined]){
   for(const flag of [undefined,"false","TRUE","1"]) assert.equal(pilotoDisponible(env,flag,node),false);
  }
 }
});
test("production no permite el piloto ni con la bandera activada",()=>{
 for(const node of ["production","development","test",undefined]) assert.equal(pilotoDisponible("production","true",node),false);
});
test("solo permite Preview o desarrollo local explícito",()=>{
 assert.equal(pilotoDisponible("preview","true","production"),true);
 assert.equal(pilotoDisponible("development","true","development"),true);
 assert.equal(pilotoDisponible(undefined,"true","development"),true);
});
test("un despliegue sin identificación Vercel no habilita el piloto en producción",()=>{
 for(const env of [undefined,"","staging","development"]) assert.equal(pilotoDisponible(env,"true","production"),false);
 assert.equal(pilotoDisponible(undefined,"true"),false);
 assert.equal(pilotoDisponible(undefined,"true","test"),false);
 assert.equal(pilotoDisponible("staging","true","development"),false);
});
