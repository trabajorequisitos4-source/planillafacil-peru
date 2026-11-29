import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "../../../lib/supabase/server";
import { revisarIncidencia } from "./actions";

type Props = { searchParams: Promise<{ estado?:string; periodo?:string }> };
type Incidencia = {
  id_incidencia:string; id_trabajador:string; fecha:string;
  tipo:string; minutos_tardanza:number|null; observacion:string;
};
type Revision = {
  id_incidencia:string; estado:string; comentario:string;
  revisado_en:string|null;
};
type Persona = {id_trabajador:string;nombres:string;apellidos:string};

const estados:Record<string,string>={
  PENDIENTE:"Pendiente",
  APROBADA:"Revisada y aprobada",
  OBSERVADA:"Observada",
  RECHAZADA:"Rechazada",
};
const tipos:Record<string,string>={
  ASISTENCIA:"Asistencia",
  INASISTENCIA:"Inasistencia reportada",
  TARDANZA:"Tardanza",
  PERMISO:"Permiso",
  DESCANSO_MEDICO:"Descanso médico",
  VACACIONES:"Vacaciones",
};

async function Contenido({searchParams}:Props){
  await connection();
  const {estado,periodo:periodoParam}=await searchParams;
  const periodo=periodoParam && /^\d{4}-(0[1-9]|1[0-2])$/.test(periodoParam)
    ? periodoParam : "2026-11";
  const [anio,mes]=periodo.split("-").map(Number);
  const siguiente=new Date(Date.UTC(anio,mes,1)).toISOString().slice(0,10);
  const supabase=await createClient();
  const {data:{user},error:authError}=await supabase.auth.getUser();
  if(authError||!user)redirect("/login");

  const {data:demo,error:demoError}=await supabase.from("entornos_demo")
    .select("id_demo").eq("id_usuario",user.id).maybeSingle();
  if(demoError)throw new Error("No se pudo consultar el entorno.");
  const {data:vigente,error:vigenciaError}=await supabase.rpc("puede_usar_demo");
  if(vigenciaError)throw new Error("No se pudo validar la demostración.");

  const [trabajadores,incidencias,revisiones]=demo ? await Promise.all([
    supabase.from("demo_trabajadores").select("id_trabajador,nombres,apellidos")
      .eq("id_demo",demo.id_demo),
    supabase.from("demo_incidencias_asistencia")
      .select("id_incidencia,id_trabajador,fecha,tipo,minutos_tardanza,observacion")
      .eq("id_demo",demo.id_demo).gte("fecha",`${periodo}-01`)
      .lt("fecha",siguiente).order("fecha",{ascending:false}),
    supabase.from("demo_incidencias_revisiones")
      .select("id_incidencia,estado,comentario,revisado_en")
      .eq("id_demo",demo.id_demo),
  ]) : [
    {data:[],error:null},{data:[],error:null},{data:[],error:null}
  ];
  if(trabajadores.error||incidencias.error||revisiones.error){
    throw new Error("No se pudo consultar las incidencias y sus revisiones.");
  }
  const personas=new Map(((trabajadores.data??[]) as Persona[]).map(p=>[
    p.id_trabajador,`${p.nombres} ${p.apellidos}`
  ]));
  const indice=new Map(((revisiones.data??[]) as Revision[]).map(r=>[r.id_incidencia,r]));
  const registros=(incidencias.data??[]) as Incidencia[];
  const pendientes=registros.filter(r=>indice.get(r.id_incidencia)?.estado==="PENDIENTE").length;

  const mensajes:Record<string,string>={
    revisado:"Decisión registrada con fecha y auditoría; no se aplicaron descuentos.",
    invalido:"Verifica la decisión y proporciona un motivo cuando se observe o rechace.",
    error:"No fue posible registrar la decisión. El registro puede haber sido revisado previamente.",
  };

  return <main className="min-h-screen bg-slate-100 px-5 py-8 text-slate-900">
    <div className="mx-auto max-w-5xl space-y-6">
      <Link href="/demo/asistencias" className="text-blue-700 underline">
        Volver a incidencias
      </Link>
      <header>
        <p className="text-sm font-bold text-blue-700">REVISIÓN DE REGISTROS · DEMOSTRACIÓN</p>
        <h1 className="mt-2 text-3xl font-bold">Revisión de incidencias laborales</h1>
        <p className="mt-2 text-slate-600">
          Cada incidencia necesita una decisión administrativa. Aprobar una incidencia
          solo confirma su revisión; no reconoce automáticamente pago, subsidio,
          ausencia injustificada ni descuento de remuneración.
        </p>
      </header>

      {estado&&mensajes[estado]&&<p role={estado==="revisado"?"status":"alert"}
        className="rounded-xl bg-blue-50 p-4 text-blue-900">{mensajes[estado]}</p>}

      <section className="rounded-xl bg-white p-5 shadow-sm">
        <form method="get" className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-2 text-sm">
            Periodo a revisar
            <input type="month" name="periodo" defaultValue={periodo}
              className="rounded-lg border p-3" required/>
          </label>
          <button type="submit" className="rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white">
            Consultar
          </button>
        </form>
        <div className="mt-4 flex flex-wrap gap-5 text-sm">
          <p>Incidencias en el periodo: <strong>{registros.length}</strong></p>
          <p>Pendientes de revisión: <strong>{pendientes}</strong></p>
        </div>
      </section>

      {!registros.length ? (
        <p className="rounded-xl bg-white p-6">No hay incidencias registradas para este periodo.</p>
      ) : (
        <div className="space-y-4">
          {registros.map(i=>{
            const revision=indice.get(i.id_incidencia);
            const esPendiente=revision?.estado==="PENDIENTE";
            return <article key={i.id_incidencia}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold">
                    {personas.get(i.id_trabajador)??"Trabajador no disponible"}
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    {i.fecha} · {tipos[i.tipo]??i.tipo}
                    {i.minutos_tardanza!=null?` · ${i.minutos_tardanza} minutos`:""}
                  </p>
                  <p className="mt-2 text-sm">
                    {i.observacion||"Sin observaciones"}
                  </p>
                </div>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-sm font-semibold">
                  {estados[revision?.estado??""]??"Sin expediente"}
                </span>
              </div>
              {esPendiente&&vigente===true ? (
                <form action={revisarIncidencia} className="mt-4 grid gap-3 border-t pt-4 sm:grid-cols-3">
                  <input type="hidden" name="id_incidencia" value={i.id_incidencia}/>
                  <label className="flex flex-col gap-2 text-sm">
                    Decisión
                    <select name="decision" className="rounded-lg border p-3" required>
                      <option value="APROBADA">Aprobar registro</option>
                      <option value="OBSERVADA">Observar / pedir sustento</option>
                      <option value="RECHAZADA">Rechazar registro</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-2 text-sm sm:col-span-2">
                    Motivo (obligatorio para observar/rechazar)
                    <input name="comentario" maxLength={500} type="text"
                      placeholder="Revisado con documentación ficticia"
                      className="rounded-lg border p-3"/>
                  </label>
                  <button type="submit"
                    className="rounded-lg bg-blue-700 px-4 py-3 font-semibold text-white sm:col-span-3">
                    Guardar decisión auditada
                  </button>
                </form>
              ) : (
                <p className="mt-3 text-sm text-slate-600">
                  {revision?.comentario || (esPendiente
                    ? "La demostración no está activa para revisar."
                    : "Decisión final registrada. No se modifica desde esta pantalla.")}
                </p>
              )}
            </article>;
          })}
        </div>
      )}
      <p className="text-xs text-slate-600">
        La información corresponde exclusivamente a un entorno ficticio. Un registro
        revisado no constituye por sí mismo autorización legal de descuento.
      </p>
    </div>
  </main>;
}

export default function RevisionIncidenciasPage(props:Props){
  return <Suspense fallback={<main className="p-8">Cargando revisión de incidencias...</main>}>
    <Contenido {...props}/>
  </Suspense>;
}
