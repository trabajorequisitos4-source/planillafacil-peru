import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "../../../lib/supabase/server";

type Evento = {
  id_acceso: number;
  id_sustento: string;
  solicitante: string;
  tipo_evento: string;
  fecha_acceso: string;
};
type Documento = {
  id_sustento: string;
  nombre_archivo: string;
};

async function Contenido() {
  await connection();
  const supabase = await createClient();
  const {data:{user},error:authError}=await supabase.auth.getUser();
  if(authError||!user)redirect("/login");

  const {data:demo,error:demoError}=await supabase.from("entornos_demo")
    .select("id_demo").eq("id_usuario",user.id).maybeSingle();
  if(demoError)throw new Error("No se pudo verificar el entorno.");

  const [accesos,documentos]=demo ? await Promise.all([
    supabase.from("demo_sustentos_accesos")
      .select("id_acceso,id_sustento,solicitante,tipo_evento,fecha_acceso")
      .eq("id_demo",demo.id_demo)
      .order("fecha_acceso",{ascending:false}).limit(100),
    supabase.from("demo_sustentos_incidencias")
      .select("id_sustento,nombre_archivo")
      .eq("id_demo",demo.id_demo),
  ]) : [
    {data:[] as Evento[],error:null},
    {data:[] as Documento[],error:null},
  ];
  if(accesos.error||documentos.error) {
    throw new Error("No se pudo consultar el historial de enlaces privados.");
  }

  const nombres=new Map(((documentos.data??[]) as Documento[])
    .map(d=>[d.id_sustento,d.nombre_archivo]));
  const eventos=(accesos.data??[]) as Evento[];

  return <main className="min-h-screen bg-slate-100 px-5 py-8 text-slate-900">
    <div className="mx-auto max-w-5xl space-y-6">
      <Link href="/demo/sustentos" className="text-blue-700 underline">
        Volver a los documentos
      </Link>
      <header>
        <p className="text-sm font-bold text-blue-700">CONTROL DOCUMENTAL · DEMOSTRACIÓN</p>
        <h1 className="mt-2 text-3xl font-bold">Auditoría de enlaces privados</h1>
        <p className="mt-2 text-slate-600">
          Consulta qué cuenta solicitó un enlace temporal para un sustento
          y cuándo se emitió. Esta auditoría no demuestra que el documento
          se haya descargado o abierto.
        </p>
      </header>
      <section className="rounded-xl bg-white p-6 shadow-sm">
        <h2 className="text-xl font-bold">Últimas emisiones de enlaces</h2>
        <p className="mt-1 text-sm text-slate-500">
          Máximo 100 eventos del entorno propietario.
        </p>
        {eventos.length===0 ? (
          <p className="mt-4 text-slate-600">
            Aún no hay solicitudes de enlaces registradas.
          </p>
        ):(
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[650px] text-left text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="p-3">Archivo</th>
                  <th className="p-3">Fecha de emisión</th>
                  <th className="p-3">Solicitante</th>
                  <th className="p-3">Evento</th>
                </tr>
              </thead>
              <tbody>
                {eventos.map(e=><tr key={e.id_acceso} className="border-t">
                  <td className="p-3 font-semibold">
                    {nombres.get(e.id_sustento)??"Documento no disponible"}
                  </td>
                  <td className="p-3">
                    {new Date(e.fecha_acceso).toLocaleString("es-PE",{
                      timeZone:"America/Lima",dateStyle:"short",timeStyle:"short",
                    })}
                  </td>
                  <td className="p-3 font-mono text-xs">{e.solicitante}</td>
                  <td className="p-3">Enlace privado emitido</td>
                </tr>)}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <p className="text-xs text-slate-600">
        Esta función está diseñada para documentos de prueba.
        Las políticas de retención y tratamiento de datos personales
        deberán definirse antes de su uso empresarial.
      </p>
    </div>
  </main>;
}

export default function AuditoriaSustentosPage() {
  return <Suspense fallback={<main className="p-8">Cargando auditoría...</main>}>
    <Contenido/>
  </Suspense>;
}
