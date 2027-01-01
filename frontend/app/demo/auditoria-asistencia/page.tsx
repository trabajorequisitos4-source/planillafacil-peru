import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "../../../lib/supabase/server";

type EventoHorario = {
  id_evento: number;
  id_trabajador: string;
  dia_semana: number;
  operacion: string;
  anterior: Record<string,unknown> | null;
  nuevo: Record<string,unknown> | null;
  creado_en: string;
};
type EventoIncidencia = {
  id_evento: number;
  id_trabajador: string;
  accion: string;
  antes: Record<string,unknown> | null;
  despues: Record<string,unknown>;
  fecha_evento: string;
};

const dias=["Lunes","Martes","Miércoles","Jueves","Viernes","Sábado","Domingo"];

function fecha(valor:string) {
  return new Date(valor).toLocaleString("es-PE",{
    timeZone:"America/Lima",day:"2-digit",month:"2-digit",
    year:"numeric",hour:"2-digit",minute:"2-digit",
  });
}
function valorHorario(o:Record<string,unknown>|null) {
  if(!o) return "Sin horario";
  return `${String(o.inicio ?? "").slice(0,5)}–${String(o.fin ?? "").slice(0,5)} · ${String(o.descanso_minutos ?? 0)} min de descanso`;
}
function valorIncidencia(o:Record<string,unknown>|null) {
  if(!o) return "Sin registro";
  const tipo=String(o.tipo??"Desconocido").replaceAll("_"," ");
  const minutos=o.minutos_tardanza==null?"":` · ${String(o.minutos_tardanza)} min`;
  return `${tipo}${minutos}${o.observacion ? ` · ${String(o.observacion)}` : ""}`;
}

async function Contenido(){
  await connection();
  const supabase=await createClient();
  const {data:{user},error:authError}=await supabase.auth.getUser();
  if(authError||!user)redirect("/login");

  const {data:demo,error:demoError}=await supabase.from("entornos_demo")
    .select("id_demo").eq("id_usuario",user.id).maybeSingle();
  if(demoError)throw new Error("No se pudo consultar el entorno demo.");

  const [tr,horarios,incidencias]= demo ? await Promise.all([
    supabase.from("demo_trabajadores")
      .select("id_trabajador,nombres,apellidos").eq("id_demo",demo.id_demo),
    supabase.from("demo_horarios_auditoria")
      .select("id_evento,id_trabajador,dia_semana,operacion,anterior,nuevo,creado_en")
      .eq("id_demo",demo.id_demo).order("creado_en",{ascending:false}).limit(100),
    supabase.from("demo_incidencias_asistencia_auditoria")
      .select("id_evento,id_trabajador,accion,antes,despues,fecha_evento")
      .eq("id_demo",demo.id_demo).order("fecha_evento",{ascending:false}).limit(100),
  ]) : [
    {data:[],error:null},{data:[],error:null},{data:[],error:null}
  ];

  if(tr.error||horarios.error||incidencias.error){
    throw new Error("No se pudo consultar el historial de auditoría.");
  }

  const personas=new Map((tr.data??[]).map(t=>[
    t.id_trabajador,`${t.nombres} ${t.apellidos}`
  ]));
  const h=(horarios.data??[]) as EventoHorario[];
  const i=(incidencias.data??[]) as EventoIncidencia[];

  return <main className="min-h-screen bg-slate-100 p-5 text-slate-900">
    <div className="mx-auto max-w-5xl space-y-6">
      <Link href="/demo/jornadas" className="text-brand underline">
        Volver a jornadas
      </Link>
      <header>
        <h1 className="mt-5 text-3xl font-bold">Historial de cambios</h1>
        <p className="mt-2 text-slate-600">
          Registro de las últimas 100 operaciones por sección, consultable
          únicamente por el propietario de esta demostración.
        </p>
      </header>

      <section className="rounded-xl bg-surface p-6 shadow-sm">
        <h2 className="text-xl font-bold">Horarios modificados</h2>
        <p className="mt-1 text-sm text-slate-500">{h.length} eventos mostrados</p>
        {h.length===0 ? <p className="mt-4">No hay cambios de horario.</p> :
          <div className="mt-4 space-y-3">
            {h.map(e=><article key={e.id_evento} className="rounded-lg border p-4">
              <p className="font-semibold">
                {personas.get(e.id_trabajador)??"Trabajador no disponible"} ·
                {" "}{dias[e.dia_semana-1]??"Día no disponible"}
              </p>
              <p className="mt-1 text-xs text-slate-500">{fecha(e.creado_en)} · {e.operacion}</p>
              <p className="mt-2 text-sm"><strong>Anterior:</strong> {valorHorario(e.anterior)}</p>
              <p className="text-sm"><strong>Nuevo:</strong> {valorHorario(e.nuevo)}</p>
            </article>)}
          </div>}
      </section>

      <section className="rounded-xl bg-surface p-6 shadow-sm">
        <h2 className="text-xl font-bold">Incidencias registradas o corregidas</h2>
        <p className="mt-1 text-sm text-slate-500">{i.length} eventos mostrados</p>
        {i.length===0 ? <p className="mt-4">No hay incidencias auditadas.</p> :
          <div className="mt-4 space-y-3">
            {i.map(e=><article key={e.id_evento} className="rounded-lg border p-4">
              <p className="font-semibold">
                {personas.get(e.id_trabajador)??"Trabajador no disponible"}
              </p>
              <p className="mt-1 text-xs text-slate-500">{fecha(e.fecha_evento)} · {e.accion}</p>
              <p className="mt-2 text-sm"><strong>Anterior:</strong> {valorIncidencia(e.antes)}</p>
              <p className="text-sm"><strong>Nuevo:</strong> {valorIncidencia(e.despues)}</p>
            </article>)}
          </div>}
      </section>
      <p className="text-xs text-slate-600">
        Auditoría de demostración. No sustituye los registros oficiales de
        asistencia ni la validación de documentos laborales.
      </p>
    </div>
  </main>;
}

export default function AuditoriaAsistenciaPage(){
  return <Suspense fallback={<main className="p-8">Cargando auditoría...</main>}>
    <Contenido />
  </Suspense>;
}
