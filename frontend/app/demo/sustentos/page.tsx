import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "../../../lib/supabase/server";
import SubirSustento from "./subir-sustento";

type Props={searchParams:Promise<{periodo?:string}>};
type Incidencia={
  id_incidencia:string;id_trabajador:string;fecha:string;tipo:string;
};
type Revision={id_incidencia:string;estado:string};
type Trabajador={id_trabajador:string;nombres:string;apellidos:string};
type Sustento={
  id_sustento:string;id_incidencia:string;nombre_archivo:string;
  descripcion:string;tipo_mime:string;tamano_bytes:number;creado_en:string;
};

async function Contenido({searchParams}:Props){
  await connection();
  const {periodo:seleccion}=await searchParams;
  const periodo=seleccion&&/^\d{4}-(0[1-9]|1[0-2])$/.test(seleccion)
    ? seleccion:"2026-11";
  const [anio,mes]=periodo.split("-").map(Number);
  const siguiente=new Date(Date.UTC(anio,mes,1)).toISOString().slice(0,10);
  const supabase=await createClient();
  const {data:{user},error:authError}=await supabase.auth.getUser();
  if(authError||!user)redirect("/login");

  const {data:demo,error:demoError}=await supabase.from("entornos_demo")
    .select("id_demo").eq("id_usuario",user.id).maybeSingle();
  if(demoError)throw new Error("No se pudo consultar el entorno.");

  const {data:activo,error:activoError}=await supabase.rpc("puede_usar_demo");
  if(activoError)throw new Error("No se pudo comprobar la vigencia de tu demostración.");

  const [trabajadores,incidencias,revisiones,sustentos]=demo?await Promise.all([
    supabase.from("demo_trabajadores")
      .select("id_trabajador,nombres,apellidos").eq("id_demo",demo.id_demo),
    supabase.from("demo_incidencias_asistencia")
      .select("id_incidencia,id_trabajador,fecha,tipo").eq("id_demo",demo.id_demo)
      .gte("fecha",`${periodo}-01`).lt("fecha",siguiente).order("fecha",{ascending:false}),
    supabase.from("demo_incidencias_revisiones")
      .select("id_incidencia,estado").eq("id_demo",demo.id_demo),
    supabase.from("demo_sustentos_incidencias")
      .select("id_sustento,id_incidencia,nombre_archivo,descripcion,tipo_mime,tamano_bytes,creado_en")
      .eq("id_demo",demo.id_demo).order("creado_en",{ascending:false}),
  ]):[
    {data:[] as Trabajador[],error:null},
    {data:[] as Incidencia[],error:null},
    {data:[] as Revision[],error:null},
    {data:[] as Sustento[],error:null},
  ];
  if(trabajadores.error||incidencias.error||revisiones.error||sustentos.error){
    throw new Error("No se pudo consultar los expedientes de la demostración.");
  }
  const personas=new Map(((trabajadores.data??[]) as Trabajador[]).map(t=>[
    t.id_trabajador,`${t.nombres} ${t.apellidos}`,
  ]));
  const estados=new Map(((revisiones.data??[]) as Revision[]).map(r=>[
    r.id_incidencia,r.estado
  ]));
  const lista=((incidencias.data??[]) as Incidencia[]).map(i=>({
    id_incidencia:i.id_incidencia,
    nombre:personas.get(i.id_trabajador)??"Trabajador no disponible",
    fecha:i.fecha,
    tipo:i.tipo.replaceAll("_"," "),
  }));
  const pendientes=lista.filter(i=>estados.get(i.id_incidencia)==="PENDIENTE");
  const idsMes=new Set(lista.map(i=>i.id_incidencia));
  const documentos=((sustentos.data??[]) as Sustento[])
    .filter(s=>idsMes.has(s.id_incidencia));

  return <main className="min-h-screen bg-slate-100 px-5 py-8 text-slate-900">
    <div className="mx-auto max-w-5xl space-y-6">
      <Link href="/demo/asistencias" className="text-blue-700 underline">
        Volver a incidencias
      </Link>
      <Link href="/demo/auditoria-sustentos" className="font-semibold text-blue-700 underline">
        Ver historial de enlaces emitidos
      </Link>
      <header>
        <p className="text-sm font-bold text-blue-700">EXPEDIENTES · ENTORNO DE PRUEBA</p>
        <h1 className="mt-2 text-3xl font-bold">Documentos de sustento</h1>
        <p className="mt-2 text-slate-600">
          Adjunta archivos ficticios para explicar las incidencias. El almacenamiento
          es privado y los enlaces de consulta caducan. Estos documentos no generan
          descuentos ni constituyen una validación laboral automática.
        </p>
      </header>

      <section className="rounded-xl bg-white p-6 shadow-sm">
        <form method="get" className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-2 text-sm">
            Periodo
            <input name="periodo" type="month" required defaultValue={periodo}
              className="rounded-lg border p-3"/>
          </label>
          <button type="submit" className="rounded-lg border px-4 py-3 font-semibold">
            Consultar mes
          </button>
        </form>
      </section>

      <section className="rounded-xl bg-white p-6 shadow-sm">
        <h2 className="text-xl font-bold">Adjuntar sustento privado</h2>
        {activo!==true||!demo?
          <p className="mt-4 rounded-lg bg-amber-50 p-4 text-amber-900">
            Necesitas una demostración activa para subir documentos.
          </p>:
          pendientes.length===0?
          <p className="mt-4 text-slate-600">
            No hay incidencias pendientes que permitan adjuntar documentos.
          </p>:
          <SubirSustento idDemo={demo.id_demo} incidencias={pendientes}/>
        }
      </section>

      <section className="rounded-xl bg-white p-6 shadow-sm">
        <h2 className="text-xl font-bold">Documentos del mes</h2>
        {documentos.length===0?(
          <p className="mt-4 text-slate-600">No hay documentos vinculados en este periodo.</p>
        ):(
          <div className="mt-5 space-y-3">
            {documentos.map(doc=>
              <article key={doc.id_sustento} className="rounded-lg border p-4">
                <p className="text-sm text-slate-600">
                  Incidencia {lista.find(i=>i.id_incidencia===doc.id_incidencia)?.fecha??""}
                </p>
                <h3 className="mt-1 font-bold">{doc.nombre_archivo}</h3>
                <p className="mt-1 text-sm">{doc.descripcion||"Sin descripción"}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {(doc.tamano_bytes/1024).toFixed(1)} KB · {doc.tipo_mime}
                </p>
                <Link href={`/demo/sustentos/archivo/${doc.id_sustento}`}
                  className="mt-3 inline-block font-semibold text-blue-700 underline">
                  Abrir archivo autorizado
                </Link>
              </article>
            )}
          </div>
        )}
      </section>
      <p className="text-xs text-slate-600">
        Utiliza únicamente archivos ficticios en esta demostración.
        El módulo no incluye análisis antivirus ni validación de documentos oficiales.
      </p>
    </div>
  </main>;
}

export default function SustentosPage(props:Props){
  return <Suspense fallback={<main className="p-8">Cargando expedientes...</main>}>
    <Contenido {...props}/>
  </Suspense>;
}
