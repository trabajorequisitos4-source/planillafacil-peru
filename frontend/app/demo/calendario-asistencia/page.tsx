import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "../../../lib/supabase/server";

type Props = { searchParams: Promise<{ periodo?: string }> };
type Dia = {
  id_trabajador: string;
  nombres: string;
  apellidos: string;
  fecha: string;
  dia_programado: boolean;
  inicio: string | null;
  fin: string | null;
  incidencia: string | null;
  minutos_tardanza: number | null;
  estado_visual: "REGISTRADO" | "PENDIENTE" | "SIN_JORNADA";
};

const estilos = {
  ASISTENCIA: "bg-emerald-100 text-emerald-950",
  INASISTENCIA: "bg-rose-100 text-rose-950",
  TARDANZA: "bg-amber-100 text-amber-950",
  PERMISO: "bg-indigo-100 text-indigo-900",
  DESCANSO_MEDICO: "bg-violet-100 text-violet-950",
  VACACIONES: "bg-indigo-100 text-indigo-950",
  PENDIENTE: "bg-orange-50 text-orange-700",
  SIN_JORNADA: "bg-slate-100 text-slate-400",
} as const;

const abreviaturas: Record<string,string> = {
  ASISTENCIA: "A",
  INASISTENCIA: "I",
  TARDANZA: "T",
  PERMISO: "P",
  DESCANSO_MEDICO: "M",
  VACACIONES: "V",
  PENDIENTE: "·",
  SIN_JORNADA: "—",
};

async function Contenido({ searchParams }: Props) {
  await connection();
  const { periodo: parametro } = await searchParams;
  const mes = parametro && /^\d{4}-(0[1-9]|1[0-2])$/.test(parametro) ? parametro : "2026-11";
  const [anio, mesNumero] = mes.split("-").map(Number);
  const diasMes = new Date(Date.UTC(anio,mesNumero,0)).getUTCDate();
  const fechas = Array.from({length:diasMes},(_,i) =>
    `${mes}-${String(i+1).padStart(2,"0")}`
  );

  const supabase = await createClient();
  const {data:{user},error:authError}=await supabase.auth.getUser();
  if(authError||!user)redirect("/login");

  const {data, error}=await supabase.rpc("calendario_asistencia_demo",{
    p_periodo:`${mes}-01`,
  });

  const filas=(data??[]) as Dia[];
  const personas=new Map<string,{nombre:string; celdas:Map<string,Dia>}>();
  for(const dia of filas){
    if(!personas.has(dia.id_trabajador)){
      personas.set(dia.id_trabajador,{
        nombre:`${dia.nombres} ${dia.apellidos}`,
        celdas:new Map(),
      });
    }
    personas.get(dia.id_trabajador)!.celdas.set(dia.fecha,dia);
  }

  const contadores=filas.reduce((a,d)=>{
    if(d.estado_visual==="REGISTRADO")a.registrados++;
    if(d.estado_visual==="PENDIENTE")a.pendientes++;
    return a;
  },{registrados:0,pendientes:0});

  return <main className="min-h-screen bg-slate-100 px-5 py-8 text-slate-900">
    <div className="mx-auto max-w-7xl space-y-6">
      <Link href="/demo/jornadas" className="text-brand underline">
        Volver a jornadas
      </Link>
      <header>
        <p className="text-sm font-bold text-brand">CONTROL MENSUAL</p>
        <h1 className="mt-2 text-3xl font-bold">Calendario de asistencias</h1>
        <p className="mt-2 text-slate-600">
          Visualización diaria de registros y jornadas vigentes, sin aplicar descuentos.
          Los días vacíos de registro no equivalen a inasistencias.
        </p>
      </header>
      <form method="get" className="flex flex-wrap items-end gap-3 rounded-xl bg-surface p-5 shadow-sm">
        <label className="flex flex-col gap-2 text-sm">
          Periodo
          <input type="month" name="periodo" defaultValue={mes}
            className="rounded-lg border p-3" required/>
        </label>
        <button type="submit" className="rounded-lg bg-brand px-5 py-3 font-semibold text-white">
          Consultar calendario
        </button>
        <Link href="/demo/asistencias"
          className="rounded-lg border border-indigo-300 px-5 py-3 font-semibold text-brand">
          Registrar incidencia
        </Link>
      </form>

      {error ? <p role="alert" className="rounded-xl bg-amber-50 p-5 text-amber-900">
        No se pudo cargar el calendario. Comprueba que tu demostración siga activa.
      </p> : <>
        <div className="grid gap-3 sm:grid-cols-3">
          {([
            ["Trabajadores",String(personas.size)],
            ["Días con registro",String(contadores.registrados)],
            ["Jornadas sin registro",String(contadores.pendientes)],
          ] as [string,string][]).map(([nombre,valor])=>
            <div key={nombre} className="rounded-xl bg-surface p-5 shadow-sm">
              <p className="text-sm text-slate-500">{nombre}</p>
              <p className="mt-2 text-2xl font-bold">{valor}</p>
            </div>)}
        </div>

        <div className="overflow-x-auto rounded-xl bg-surface shadow-sm">
          <table className="w-full min-w-[1200px] border-collapse text-center text-xs">
            <thead className="bg-slate-50">
              <tr>
                <th scope="col" className="sticky left-0 z-10 min-w-[180px] bg-slate-50 p-3 text-left">
                  Trabajador
                </th>
                {fechas.map(f=><th scope="col" className="min-w-8 p-2" key={f}>{Number(f.slice(-2))}</th>)}
              </tr>
            </thead>
            <tbody>
              {Array.from(personas.entries()).map(([id,p])=>
                <tr key={id} className="border-t">
                  <th scope="row" className="sticky left-0 z-10 bg-surface p-3 text-left font-semibold">
                    {p.nombre}
                  </th>
                  {fechas.map(f=>{
                    const dia=p.celdas.get(f);
                    const estado=dia?.incidencia ?? dia?.estado_visual ?? "SIN_JORNADA";
                    const clase=estilos[estado as keyof typeof estilos]??"bg-slate-100";
                    const etiqueta=abreviaturas[estado]??"?";
                    const detalle=dia
                      ? `${f}: ${estado}${dia.minutos_tardanza==null?"":` (${dia.minutos_tardanza} min)`}`
                      : `${f}: antes del ingreso`;
                    return <td key={f} className="p-1">
                      <span title={detalle} aria-label={detalle}
                        className={`inline-flex h-8 w-8 items-center justify-center rounded-md font-semibold ${clase}`}>
                        {etiqueta}
                      </span>
                    </td>;
                  })}
                </tr>)}
            </tbody>
          </table>
        </div>

        <section className="rounded-xl bg-surface p-5">
          <h2 className="font-bold">Leyenda</h2>
          <div className="mt-3 flex flex-wrap gap-3 text-sm">
            {Object.entries(abreviaturas).map(([k,v])=>
              <span key={k} className="inline-flex items-center gap-1">
                <span className={`rounded px-2 py-1 font-bold ${estilos[k as keyof typeof estilos]}`}>{v}</span>
                {k.replaceAll("_"," ").toLowerCase()}
              </span>)}
          </div>
          <p className="mt-4 text-xs text-slate-600">
            Las celdas representan registros de demostración.
            Los feriados, descansos legales y jornadas especiales todavía no están modelados.
            El horario histórico se consulta según la vigencia del día concreto.
          </p>
        </section>
      </>}
    </div>
  </main>;
}

export default function CalendarioAsistenciaPage(props:Props) {
  return <Suspense fallback={<main className="p-8">Cargando calendario...</main>}>
    <Contenido {...props}/>
  </Suspense>;
}
