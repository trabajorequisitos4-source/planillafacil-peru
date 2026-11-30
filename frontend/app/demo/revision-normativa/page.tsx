import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "../../../lib/supabase/server";
import {
 presentarEvidencia, invitarValidador, responderInvitacion, revisarEvidencia,
} from "./actions";

type Props={searchParams:Promise<{estado?:string}>};
type Regla={id_regla:string;codigo:string;vigente_desde:string};
type Catalogo={codigo:string;nombre:string};
type Invitacion={id_demo:string;activo:boolean;aceptado_en:string|null};
type Expediente={
 id_expediente:string;id_demo:string;codigo:string;nombre:string;
 ambito:string;url_evidencia:string;resumen:string;estado:string;
 comentario_revision:string;creado_en:string;revisado_en:string|null;
 soy_propietario:boolean;puedo_revisar:boolean;
};
type Resumen={codigo:string;nombre:string;pendientes:number;revisadas:number;observadas:number;descartadas:number;habilitado_para_calculo:boolean};
const estados:Record<string,string>={
 evidencia_creada:"Se registró un expediente documental pendiente de revisión.",
 evidencia_invalida:"Verifica el concepto, la URL y la explicación (mínimo 30 caracteres).",
 evidencia_error:"No se pudo registrar la evidencia. Revisa tu demo y la información.",
 invitado:"Invitación creada. El revisor debe aceptarla para ver expedientes.",
 revocado:"Autorización revocada. El revisor ya no puede consultar expedientes.",
 invitacion_invalida:"Datos de invitación inválidos.",
 invitacion_error:"No se pudo actualizar la invitación. Verifica la cuenta confirmada.",
 aceptada:"Invitación aceptada. Ahora tienes acceso a la cola de revisión.",
 rechazada:"Invitación rechazada sin conceder acceso.",
 revision_invalida:"Escribe la decisión y un comentario suficiente cuando corresponda.",
 revision_error:"No se pudo revisar el expediente. Puede que ya tenga decisión o no tengas permiso.",
 revisada:"Decisión documental auditada. No se activaron bases de cálculo.",
};
const AMBITOS=["ONP","AFP","ESSALUD","RENTA_QUINTA","CTS","GRATIFICACIONES"];

async function Contenido({searchParams}:Props){
 await connection();
 const {estado:mensaje}=await searchParams;
 const supabase=await createClient();
 const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user)redirect("/login");
 const {data:demo,error:demoError}=await supabase.from("entornos_demo")
  .select("id_demo").eq("id_usuario",user.id).maybeSingle();
 if(demoError)throw new Error("No se pudo consultar la demo.");
 const [reglas,catalogo,invitaciones,expedientes,resumen]=await Promise.all([
  supabase.from("conceptos_laborales_reglas_demo")
   .select("id_regla,codigo,vigente_desde").order("codigo"),
  supabase.from("catalogo_conceptos_laborales_demo").select("codigo,nombre"),
  supabase.from("demo_validadores_normativos")
   .select("id_demo,activo,aceptado_en").eq("id_usuario",user.id)
   .eq("activo",true).is("aceptado_en",null),
  supabase.rpc("listar_evidencias_normativas_demo"),
  demo?supabase.rpc("resumen_validacion_normativa_demo"):
   Promise.resolve({data:[] as Resumen[],error:null}),
 ]);
 if(reglas.error||catalogo.error||invitaciones.error||expedientes.error||resumen.error)
  throw new Error("No se pudo cargar el control de revisión documental.");

 const nombres=new Map(((catalogo.data??[]) as Catalogo[])
  .map(c=>[c.codigo,c.nombre]));
 const reglasLista=(reglas.data??[]) as Regla[];
 const expedientesLista=(expedientes.data??[]) as Expediente[];
 const cola=expedientesLista.filter(e=>e.puedo_revisar&&e.estado==="PENDIENTE_REVISION");
 const conteo=(resumen.data??[]) as Resumen[];
 const pendientes=conteo.reduce((n,x)=>n+x.pendientes,0);
 const revisadas=conteo.reduce((n,x)=>n+x.revisadas,0);
 const errores=["evidencia_invalida","evidencia_error","invitacion_invalida",
  "invitacion_error","revision_invalida","revision_error"];

 return <main className="min-h-screen bg-slate-100 px-5 py-8 text-slate-900">
  <div className="mx-auto max-w-6xl space-y-6">
   <Link href="/demo/conceptos-laborales" className="text-blue-700 underline">
    Volver a la matriz laboral
   </Link>
   {demo&&<Link href="/demo/auditoria-normativa"
     className="font-semibold text-blue-700 underline">Ver auditoría de invitaciones y decisiones</Link>}
   {demo&&<Link href="/demo/cobertura-normativa"
     className="ml-4 font-semibold text-blue-700 underline">Ver cobertura documental</Link>}
   <header>
    <p className="text-sm font-semibold text-blue-700">CONTROL DOCUMENTAL DE REGLAS · DEMO</p>
    <h1 className="mt-2 text-3xl font-bold">Revisión de evidencias normativas</h1>
    <p className="mt-2 text-slate-600">
     Presenta referencias normativas, solicita una revisión independiente
     y consulta cada decisión. Una evidencia revisada no es una regla
     legalmente aprobada: no cambia los descuentos ni habilita planillas.
    </p>
   </header>

   {mensaje&&estados[mensaje]&&<p role={errores.includes(mensaje)?"alert":"status"}
     className="rounded-xl bg-blue-50 p-4 text-blue-950">{estados[mensaje]}</p>}

   <section className="grid gap-3 sm:grid-cols-3">
    {([
     ["Conceptos identificados",conteo.length],
     ["Expedientes pendientes",pendientes],
     ["Evidencias revisadas",revisadas],
    ] as [string,number][]).map(([titulo,cantidad])=>
     <div key={titulo} className="rounded-xl bg-white p-5 shadow-sm">
      <p className="text-sm text-slate-600">{titulo}</p>
      <p className="mt-2 text-2xl font-bold">{cantidad}</p>
     </div>)}
   </section>

   {(invitaciones.data??[]).length>0&&(
    <section className="rounded-xl border border-amber-200 bg-white p-6 shadow-sm">
     <h2 className="text-xl font-bold">Invitaciones por responder</h2>
     <p className="mt-2 text-sm text-slate-600">
      Aceptar permite consultar y revisar únicamente evidencias normativas
      del entorno indicado. No concede acceso a trabajadores ni a planillas.
     </p>
     {(invitaciones.data as Invitacion[]).map(i=>
      <form key={i.id_demo} action={responderInvitacion}
       className="mt-4 flex flex-wrap items-center gap-3 rounded-lg border p-3">
       <input type="hidden" name="id_demo" value={i.id_demo}/>
       <span className="flex-1 text-xs text-slate-600">Entorno: {i.id_demo}</span>
       <button name="respuesta" value="ACEPTAR"
        className="rounded-lg bg-blue-700 px-4 py-2 text-white">Aceptar</button>
       <button name="respuesta" value="RECHAZAR"
        className="rounded-lg border px-4 py-2">Rechazar</button>
      </form>)}
    </section>
   )}

   {demo&&<>
    <section className="rounded-xl bg-white p-6 shadow-sm">
     <h2 className="text-xl font-bold">1. Presentar una evidencia</h2>
     <p className="mt-2 text-sm text-slate-600">
      Utiliza una fuente verificable y explica su ámbito. El expediente se
      considera pendiente incluso si contiene una URL oficial.
     </p>
     <form action={presentarEvidencia} className="mt-4 grid gap-4 sm:grid-cols-2">
      <label className="flex flex-col gap-2 text-sm">Concepto
       <select name="id_regla" className="rounded-lg border p-3" required>
        <option value="">Seleccionar concepto</option>
        {reglasLista.map(r=>
         <option key={r.id_regla} value={r.id_regla}>
          {nombres.get(r.codigo)??r.codigo} · desde {r.vigente_desde}
         </option>)}
       </select>
      </label>
      <label className="flex flex-col gap-2 text-sm">Base a revisar
       <select name="ambito" className="rounded-lg border p-3" required>
        {AMBITOS.map(a=><option key={a} value={a}>{a.replaceAll("_"," ")}</option>)}
       </select>
      </label>
      <label className="flex flex-col gap-2 text-sm sm:col-span-2">
       Enlace HTTPS de evidencia
       <input name="url_evidencia" type="url" maxLength={1000}
        placeholder="https://www.gob.pe/..." required
        className="rounded-lg border p-3"/>
      </label>
      <label className="flex flex-col gap-2 text-sm sm:col-span-2">
       Justificación documental (mínimo 30 caracteres)
       <textarea name="resumen" minLength={30} maxLength={2000}
        rows={4} required className="rounded-lg border p-3"
        placeholder="Explica qué demuestra la fuente, el periodo y las condiciones de aplicación."/>
      </label>
      <button className="rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white sm:col-span-2">
       Presentar expediente pendiente
      </button>
     </form>
    </section>

    <section className="rounded-xl bg-white p-6 shadow-sm">
     <h2 className="text-xl font-bold">2. Invitar un revisor independiente</h2>
     <p className="mt-2 text-sm text-slate-600">
      Debe existir otra cuenta con correo confirmado. La invitación necesita
      aceptación y puede revocarse sin borrar el historial de decisiones.
     </p>
     <form action={invitarValidador} className="mt-4 flex flex-wrap items-end gap-3">
      <label className="flex min-w-[230px] flex-1 flex-col gap-2 text-sm">
       Correo de otra cuenta
       <input type="email" name="correo" maxLength={254} required
        placeholder="revisor@ejemplo.com" className="rounded-lg border p-3"/>
      </label>
      <button name="operacion" value="INVITAR"
       className="rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white">
       Invitar
      </button>
      <button name="operacion" value="REVOCAR"
       className="rounded-lg border px-5 py-3 font-semibold">Revocar</button>
     </form>
    </section>
   </>}

   {cola.length>0&&<section className="rounded-xl bg-white p-6 shadow-sm">
    <h2 className="text-xl font-bold">3. Mi cola de revisión ({cola.length})</h2>
    <div className="mt-5 space-y-4">
     {cola.map(e=><article key={e.id_expediente} className="rounded-lg border p-5">
      <h3 className="font-semibold">{e.nombre} · {e.ambito}</h3>
      <p className="mt-2 text-sm text-slate-700">{e.resumen}</p>
      <a href={e.url_evidencia} target="_blank" rel="noopener noreferrer"
       className="mt-2 inline-block text-sm text-blue-700 underline">
       Abrir evidencia externa (verifica la fuente)
      </a>
      <form action={revisarEvidencia} className="mt-4 grid gap-3 sm:grid-cols-2">
       <input type="hidden" name="id_expediente" value={e.id_expediente}/>
       <label className="flex flex-col gap-2 text-sm">Decisión documental
        <select name="decision" className="rounded-lg border p-3">
         <option value="EVIDENCIA_REVISADA">Evidencia examinada</option>
         <option value="OBSERVADA">Observar y pedir correcciones</option>
         <option value="DESCARTADA">Descartar evidencia</option>
        </select>
       </label>
       <label className="flex flex-col gap-2 text-sm">Comentario (obligatorio para observar/descartar)
        <input name="comentario" maxLength={1000}
         className="rounded-lg border p-3"/>
       </label>
       <button className="rounded-lg bg-blue-700 px-4 py-3 font-semibold text-white sm:col-span-2">
        Registrar decisión auditada
       </button>
      </form>
     </article>)}
    </div>
   </section>}

   <section className="rounded-xl bg-white p-6 shadow-sm">
    <h2 className="text-xl font-bold">Historial documental ({expedientesLista.length})</h2>
    {expedientesLista.length===0?<p className="mt-3 text-slate-600">
     Todavía no hay expedientes visibles para tu cuenta.
    </p>:<div className="mt-4 space-y-3">
     {expedientesLista.map(e=><article key={e.id_expediente}
      className="rounded-lg border p-4">
      <div className="flex flex-wrap justify-between gap-3">
       <h3 className="font-semibold">{e.nombre} · {e.ambito}</h3>
       <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold">
        {e.estado.replaceAll("_"," ")}
       </span>
      </div>
      <p className="mt-2 text-sm text-slate-700">{e.resumen}</p>
      {e.comentario_revision&&<p className="mt-2 text-sm text-amber-900">
       Revisión: {e.comentario_revision}
      </p>}
      <a href={e.url_evidencia} target="_blank" rel="noopener noreferrer"
       className="mt-2 inline-block text-sm text-blue-700 underline">
       Consultar referencia aportada
      </a>
     </article>)}
    </div>}
   </section>
   <p className="text-sm font-semibold text-amber-900">
    Una revisión documental no establece si el concepto está afecto o no
    a ONP, AFP, EsSalud, quinta categoría, CTS o gratificaciones.
    No se habilitan importes para pagar.
   </p>
  </div>
 </main>;
}
export default function RevisionNormativaPage(props:Props){
 return <Suspense fallback={<main className="p-8">Cargando revisión normativa...</main>}>
  <Contenido {...props}/>
 </Suspense>;
}
