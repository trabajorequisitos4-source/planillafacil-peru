import test from "node:test";
import assert from "node:assert/strict";
import {pilotoDisponible} from "./publicacion.ts";

test("el piloto permanece bloqueado por defecto en todos los entornos",()=>{
 for(const env of ["production","preview","development",undefined]){
  assert.equal(pilotoDisponible(env,undefined),false);
  assert.equal(pilotoDisponible(env,"false"),false);
 }
});
test("production no permite el piloto ni con la bandera activada",()=>{
 assert.equal(pilotoDisponible("production","true"),false);
});
test("solo permite pruebas explícitas fuera de producción",()=>{
 assert.equal(pilotoDisponible("preview","true"),true);
 assert.equal(pilotoDisponible("development","true"),true);
 assert.equal(pilotoDisponible(undefined,"true"),true);
});
