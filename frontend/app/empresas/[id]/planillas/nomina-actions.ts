"use server";
import {createClient} from "../../../../lib/supabase/server";
import {pilotoHabilitado} from "../../../../lib/mype/publicacion";
import {UUID} from "../../../../lib/mensajes-sprint2";
import {limitesMes,seleccionarVigencia,type Vigencia} from "../../../../lib/mype/periodo";
import {seleccionarParametroVigente,type Parametro} from "../../../../lib/mype/parametros";
import {codigosQuinta,reglaQuintaVersionada} from "../../../../lib/mype/reglas-quinta";
import {nomina,type NominaEntrada} from "../../../../lib/mype/nomina";
type Resultado={error?:string;resultado?:ReturnType<typeof nomina>;versiones?:string[];revision?:number;aviso?:string;documento?:{periodo:string;empresa:string;trabajador:string}};
type Historial=Vigencia & {id_historial:string;sueldo_basico:number;regimen_trabajador:NominaEntrada["regimen"];sistema_pension:string;codigo_afp:string|null;tipo_comision:string|null};
type Version=Parametro & {id_version:string};
function texto(f:FormData,k:string,max=2000){const v=f.get(k);if(typeof v!=="string"||v.length>max)throw Error("Campo inválido: "+k);return v.trim();}
function monto(s:string){if(!/^\d{1,8}(\.\d{1,2})?$/.test(s))throw Error("Importe inválido");return Math.round(Number(s)*100);}
function entero(s:string){if(!/^\d{1,4}$/.test(s))throw Error("Entero inválido");return Number(s);}
export async function calcularNominaEmpresarial(_prev:Resultado,f:FormData):Promise<Resultado>{
 if (!pilotoHabilitado()) return {error:"Motor MYPE experimental no habilitado."};
 try{
 const id=texto(f,"empresa",36),trabajador=texto(f,"trabajador",36),periodo=texto(f,"periodo",7),lim=limitesMes(periodo);
 if(!UUID.test(id)||!UUID.test(trabajador)||!lim)throw Error("Empresa, trabajador o periodo inválido");
 const supabase=await createClient();
 const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user)return {error:"Inicie sesión"};
 const {data:rol,error:rolError}=await supabase.rpc("mi_rol_en_empresa",{p_id_empresa:id});
 if(rolError||!["DUENO","CONTADOR"].includes(String(rol)))return {error:"Sin autorización"};
 const [{data:empresa,error:ee},{data:t,error:te}]=await Promise.all([
 supabase.from("empresas").select("regimen_empresa,razon_social").eq("id_empresa",id).maybeSingle(),
 supabase.from("trabajadores") .select("nombres,apellidos,fecha_ingreso,fecha_cese,historial_laboral(id_historial,vigente_desde,vigente_hasta,sueldo_basico,regimen_trabajador,sistema_pension,codigo_afp,tipo_comision)").eq("id_empresa",id).eq("id_trabajador",trabajador).maybeSingle()
 ]);
 if(ee||te||!empresa||!t||!["MICRO","PEQUENA"].includes(empresa.regimen_empresa))return {error:"No se pudo consultar el trabajador del piloto"};
 const h=seleccionarVigencia(t.historial_laboral as Historial[],lim.inicio,lim.fin);
 if(!h||t.fecha_ingreso>lim.inicio||t.fecha_cese&&t.fecha_cese<lim.fin)return {error:"Historial incompleto o mes parcial: revisión manual requerida"};
 if(h.regimen_trabajador==="PEQUENA_REMYPE"&&empresa.regimen_empresa==="MICRO")return {error:"Régimen requiere revisión histórica"};
 const codigos=["RMV_MYPE","UIT_MYPE","ESSALUD_MYPE","EXTRA_12_MYPE","EXTRA_3_MYPE","ASIG_FAMILIAR_MYPE","ONP_TASA","AFP_APORTE","AFP_PRIMA","AFP_TOPE_SEGURO","AFP_COMISION_FLUJO","AFP_COMISION_SALDO"];
 const {data:tasas,error}=await supabase.from("parametros_laborales_versiones").select("id_version,codigo,alcance,estado,valor,vigencia_desde,vigencia_hasta,fuente_url,parametros_laborales!inner(activo)").eq("parametros_laborales.activo",true).eq("estado","APROBADO").in("codigo",codigos).lte("vigencia_desde",lim.fin).or("vigencia_hasta.is.null,vigencia_hasta.gt."+lim.inicio);
 if(error)return {error:"No se pudieron consultar los parámetros aprobados"};
 const ejercicioInicio=periodo.slice(0,4)+"-01-01",ejercicioFin=periodo.slice(0,4)+"-12-31";
 const {data:reglas,error:errorReglas}=await supabase.from("parametros_laborales_versiones").select("id_version,codigo,alcance,estado,valor,vigencia_desde,vigencia_hasta,fuente_url,parametros_laborales!inner(activo)").eq("parametros_laborales.activo",true).eq("estado","APROBADO").in("codigo",codigosQuinta).lte("vigencia_desde",ejercicioFin).or("vigencia_hasta.is.null,vigencia_hasta.gt."+ejercicioInicio);
 if(errorReglas)return {error:"No se pudo consultar la escala anual aprobada de quinta categoría"};
 const versiones:string[]=[];
 const regla=reglaQuintaVersionada((reglas??[]) as Version[],ejercicioInicio,ejercicioFin);
 for(const idVersion of regla.versiones){if(!UUID.test(idVersion))throw Error("Versión tributaria inválida");versiones.push(idVersion);}
 const valor=(codigo:string,alcance="GENERAL")=>{const {parametro,valor}=seleccionarParametroVigente((tasas??[]) as Version[],codigo,alcance,lim.inicio,lim.fin);if(!UUID.test(parametro.id_version))throw Error("Versión no encontrada");versiones.push(parametro.id_version);return valor;};
 const bp=(c:string,a="GENERAL")=>Math.round(valor(c,a)*100);
 let pension:NominaEntrada["pension"];
 if(h.sistema_pension==="ONP")pension={sistema:"ONP",tasa:bp("ONP_TASA")};
 else if(h.sistema_pension==="AFP"&&h.codigo_afp&&["FLUJO","MIXTA"].includes(h.tipo_comision??"")){
 const comisionFlujo=h.tipo_comision==="FLUJO"?bp("AFP_COMISION_FLUJO",h.codigo_afp):0;
 if(h.tipo_comision==="MIXTA")valor("AFP_COMISION_SALDO",h.codigo_afp);
 pension={sistema:"AFP",aporte:bp("AFP_APORTE"),prima:bp("AFP_PRIMA"),comisionFlujo,topeSeguro:Math.round(valor("AFP_TOPE_SEGURO")*100)};
 }else throw Error("Configuración pensionaria inválida");
 const dias=texto(f,"incidencias").split(/\r?\n/).filter(Boolean).map(linea=>{const [fecha,extra,tarde,...sobran]=linea.split(",").map(x=>x.trim());if(sobran.length||!fecha||extra===undefined||tarde===undefined||fecha<lim.inicio||fecha>lim.fin||!/^\d{4}-\d{2}-\d{2}$/.test(fecha))throw Error("Incidencia fuera del mes o inválida");return {fecha,extraMin:entero(extra),tardanzaMin:entero(tarde)};});
 const historialTexto=texto(f,"retenciones");
 const historial=historialTexto===""?[]:historialTexto.split(",").map(x=>monto(x.trim()));
 const rmv=Math.round(valor("RMV_MYPE")*100);
 const asignacion=f.get("asignacion")==="on"?Math.round(rmv*bp("ASIG_FAMILIAR_MYPE")/10000):0;
 const salud=texto(f,"salud");
 if(salud!=="ESSALUD"&&salud!=="SIS")throw Error("Cobertura inválida");
 const entrada:NominaEntrada={periodo,regimen:h.regimen_trabajador,remypeValidado:f.get("remype")==="on",derechosRevisados:f.get("derechos")==="on",mesCompleto:true,asistenciaRevisada:f.get("asistencia")==="on",sueldo:monto(String(h.sueldo_basico)),rmv,jornadaMinutos:entero(texto(f,"jornada")),dias,feriadosSinDescanso:entero(texto(f,"feriados")),extra1Bp:bp("EXTRA_12_MYPE"),extra2Bp:bp("EXTRA_3_MYPE"),asignacionFamiliar:asignacion,otrasRemuneraciones:monto(texto(f,"otrosHaberes")),pension,salud,essaludBp:salud==="ESSALUD"?bp("ESSALUD_MYPE"):0,sisAporte:salud==="SIS"?monto(texto(f,"sis")):0,tributacion:{regla:regla.regla,mes:Number(periodo.slice(5)),uit:Math.round(valor("UIT_MYPE")*100),ingresosPrevios:monto(texto(f,"ingresosPrevios")),gratificacionesRestantes:monto(texto(f,"gratificacionesRestantes")),extrasYaPagadosMes:monto(texto(f,"extrasYaPagadosMes")),retencionesPrevias:historial,retenidoEsteMes:monto(texto(f,"retenidoEsteMes"))},otrosDescuentos:monto(texto(f,"descuentos"))};
 const resultado=nomina(entrada);
 const documento={periodo,empresa:String(empresa.razon_social),trabajador:String(t.apellidos)+", "+String(t.nombres)};
 if(f.get("accion")==="guardar"){
   const {data:revision,error:guardarError}=await supabase.rpc("mype_registrar_entrada",{p_empresa:id,p_periodo:lim.inicio,p_trabajador:trabajador,p_datos:{entrada,id_historial:h.id_historial,versiones,regla:"nomina-piloto-v3"}});
   if(guardarError||!Number.isInteger(Number(revision))||Number(revision)<=0)return {resultado,versiones,documento,aviso:"Cálculo disponible; no se pudo guardar el borrador. Revise habilitación de base y permisos."};
   return {resultado,versiones,documento,revision:Number(revision)};
 }
 return {resultado,versiones,documento};
 }catch(e){return {error:e instanceof Error?e.message:"No se pudo calcular la nómina"};}
}
