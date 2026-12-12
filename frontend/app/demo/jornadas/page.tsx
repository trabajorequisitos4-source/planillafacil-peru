import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "../../../lib/supabase/server";
import { guardarHorario } from "./actions";

type Props = { searchParams: Promise<{ periodo?: string; estado?: string }> };

type Trabajador = {
  id_trabajador: string;
  nombres: string;
  apellidos: string;
  fecha_ingreso: string;
};
type Horario = {
  id_trabajador: string;
  dia_semana: number;
  inicio: string | null;
  fin: string | null;
  descanso_minutos: number;
  laborable: boolean;
  vigente_desde: string;
  vigente_hasta: string | null;
};
type Resumen = {
  id_trabajador: string;
  nombres: string;
  apellidos: string;
  dias_configurados: number;
  dias_programados: number;
  dias_con_registro: number;
  dias_sin_registro: number;
  asistencias: number;
  inasistencias_reportadas: number;
  tardanzas: number;
  minutos_tardanza: number;
  permisos: number;
  descansos_medicos: number;
  vacaciones_reportadas: number;
  incidencias_fuera_horario: number;
  horas_programadas: number | string;
};

const dias = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

async function Contenido({ searchParams }: Props) {
  await connection();
  const { periodo: mesParam, estado } = await searchParams;
  const mes = mesParam && /^\d{4}-(0[1-9]|1[0-2])$/.test(mesParam) ? mesParam : "2026-11";

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");

  const { data: demo, error: demoError } = await supabase
    .from("entornos_demo").select("id_demo")
    .eq("id_usuario",user.id).maybeSingle();
  if (demoError) throw new Error("No se pudo consultar el entorno demo.");

  const { data: activo, error: activoError } = await supabase.rpc("puede_usar_demo");
  if (activoError) throw new Error("No se pudo comprobar la vigencia del demo.");

  const [tr,hr] = demo
    ? await Promise.all([
        supabase.from("demo_trabajadores")
          .select("id_trabajador,nombres,apellidos,fecha_ingreso")
          .eq("id_demo",demo.id_demo).order("apellidos"),
        supabase.from("demo_horarios_vigencias")
          .select("id_trabajador,dia_semana,inicio,fin,descanso_minutos,laborable,vigente_desde,vigente_hasta")
          .eq("id_demo",demo.id_demo),
      ])
    : [{ data: [] as Trabajador[], error: null },{ data: [] as Horario[], error: null }];
  if (tr.error || hr.error) {
    throw new Error("No se pudieron consultar los trabajadores u horarios.");
  }
  const trabajadores = (tr.data ?? []) as Trabajador[];
  const versiones = (hr.data ?? []) as Horario[];
  // La tabla semanal representa el horario vigente el primer día del mes consultado.
  // El reporte mensual, en cambio, calcula la vigencia de cada día del mes.
  const referencia = `${mes}-01`;
  const horarios = versiones.filter(h =>
    h.vigente_desde <= referencia &&
    (h.vigente_hasta === null || h.vigente_hasta > referencia)
  );
  const indice = new Map(horarios.map(h => [`${h.id_trabajador}:${h.dia_semana}`,h]));

  let resumen: Resumen[] = [];
  let errorReporte = "";
  if (activo === true && demo) {
    const { data, error } = await supabase.rpc("resumen_asistencia_demo",{
      p_periodo: `${mes}-01`,
    });
    if (error) {
      errorReporte = "No se pudo cargar el reporte mensual.";
    } else {
      resumen = (data ?? []) as Resumen[];
    }
  }

  const totales = resumen.reduce((a,r) => ({
    programados:a.programados+Number(r.dias_programados),
    registrados:a.registrados+Number(r.dias_con_registro),
    pendientes:a.pendientes+Number(r.dias_sin_registro),
    tardanzas:a.tardanzas+Number(r.tardanzas),
  }),{ programados:0,registrados:0,pendientes:0,tardanzas:0 });

  const mensajes: Record<string,string> = {
    guardado:"Nueva versión del horario registrada desde la fecha indicada, sin modificar meses previos.",
    invalido:"Verifica trabajador, día, horas y descanso.",
    error:"No se pudo guardar el horario. Revisa los datos y la sesión.",
  };

  return (
    <main className="min-h-screen bg-slate-100 px-5 py-8 text-slate-900">
      <div className="mx-auto max-w-6xl space-y-6">
        <Link href="/demo/planillas" className="text-blue-700 underline">
          Volver a planillas
        </Link>
        <header>
          <p className="text-sm font-semibold text-blue-700">PLANILLAFÁCIL · CONTROL DE ASISTENCIA</p>
          <h1 className="mt-2 text-3xl font-bold">Jornadas y control mensual</h1>
          <p className="mt-2 text-slate-600">
            Configura horarios de referencia y revisa los registros. Ningún día pendiente
            se considera automáticamente una inasistencia ni genera descuento salarial.
          </p>
        </header>

        {estado && mensajes[estado] && (
          <div role={estado==="guardado"?"status":"alert"}
            className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-blue-900">
            {mensajes[estado]}
          </div>
        )}

        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <h2 className="text-xl font-bold">Horarios semanales por trabajador</h2>
          <p className="mt-2 text-sm text-slate-600">
            Se muestra la jornada vigente al primer día de ${mes}. El reporte mensual
            utiliza el horario vigente de cada fecha, aunque haya cambios dentro del mes.
            «Sin horario» no determina por sí mismo un descanso legal.
          </p>
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[840px] text-left text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="p-3">Trabajador</th>
                  {dias.map(d=><th key={d} className="p-3">{d}</th>)}
                </tr>
              </thead>
              <tbody>
                {trabajadores.map(t=>(
                  <tr key={t.id_trabajador} className="border-t">
                    <td className="p-3 font-semibold">{t.nombres} {t.apellidos}</td>
                    {dias.map((d,i)=>{
                      const h=indice.get(`${t.id_trabajador}:${i+1}`);
                      return <td key={d} className="p-3 text-xs">
                        {h?.laborable && h.inicio && h.fin ? (
                          <span className="font-medium text-blue-800">
                            {h.inicio.slice(0,5)}–{h.fin.slice(0,5)}
                            <span className="block font-normal text-slate-500">
                              Desc. {h.descanso_minutos} min
                            </span>
                          </span>
                        ) : h && !h.laborable ? (
                          <span className="text-slate-600">Día sin jornada</span>
                        ) : <span className="text-slate-400">Sin horario</span>}
                      </td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {activo===true ? (
            <form action={guardarHorario}
              className="mt-6 grid gap-4 border-t pt-5 sm:grid-cols-2 lg:grid-cols-4">
              <label className="flex flex-col gap-2 text-sm">
                Trabajador
                <select name="id_trabajador" required className="rounded-lg border p-3">
                  <option value="">Seleccionar</option>
                  {trabajadores.map(t=><option value={t.id_trabajador} key={t.id_trabajador}>
                    {t.nombres} {t.apellidos}
                  </option>)}
                </select>
              </label>
              <label className="flex flex-col gap-2 text-sm">
                Día
                <select name="dia_semana" className="rounded-lg border p-3">
                  {dias.map((d,i)=><option key={d} value={i+1}>{d}</option>)}
                </select>
              </label>
              <label className="flex flex-col gap-2 text-sm">
                Vigente desde
                <input type="date" name="vigente_desde" required
                  defaultValue="2026-12-01" className="rounded-lg border p-3"/>
              </label>
              <label className="flex flex-col gap-2 text-sm">
                Tipo de día
                <select name="laborable" className="rounded-lg border p-3">
                  <option value="SI">Con horario</option>
                  <option value="NO">Sin horario / quitar horario</option>
                </select>
              </label>
              <label className="flex flex-col gap-2 text-sm">
                Descanso (minutos)
                <input type="number" name="descanso_minutos" min="0" max="1439"
                  defaultValue="60" required className="rounded-lg border p-3"/>
              </label>
              <label className="flex flex-col gap-2 text-sm">
                Entrada
                <input type="time" name="inicio" defaultValue="09:00" required
                  className="rounded-lg border p-3"/>
              </label>
              <label className="flex flex-col gap-2 text-sm">
                Salida
                <input type="time" name="fin" defaultValue="18:00" required
                  className="rounded-lg border p-3"/>
              </label>
              <div className="flex items-end lg:col-span-2">
                <button type="submit"
                  className="w-full rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white hover:bg-blue-800">
                  Guardar día de horario
                </button>
              </div>
            </form>
          ) : <p className="mt-5 rounded-lg bg-amber-50 p-4">
            Necesitas una demostración activa para modificar horarios.
          </p>}
          <p className="mt-3 text-xs text-slate-500">
            Los cambios solo se aplican desde su fecha de vigencia y no pueden
            comenzar en el pasado. En esta fase se admiten horarios de un solo tramo
            dentro del mismo día, sin jornadas nocturnas ni turnos rotativos.
          </p>
        </section>

        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold">Cobertura mensual de registros</h2>
            <div className="flex flex-wrap gap-4">
              <Link href="/demo/asistencias" className="font-semibold text-blue-700 underline">
                Registrar incidencias
              </Link>
              <Link href="/demo/auditoria-asistencia" className="font-semibold text-blue-700 underline">
                Ver auditoría de cambios
              </Link>
              <Link href="/demo/calendario-asistencia" className="font-semibold text-blue-700 underline">
                Calendario diario
              </Link>
              <Link href="/demo/revision-incidencias" className="font-semibold text-blue-700 underline">
                Revisar incidencias
              </Link>
              <Link href="/demo/periodos-asistencia" className="font-semibold text-blue-700 underline">
                Estados y cierre del mes
              </Link>
            </div>
          </div>
          <form method="get" className="mt-4 flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-2 text-sm">
              Periodo
              <input type="month" name="periodo" defaultValue={mes}
                required className="rounded-lg border p-3"/>
            </label>
            <button type="submit" className="rounded-lg border px-4 py-3 font-medium">
              Consultar
            </button>
          </form>
          {errorReporte ? <p role="alert" className="mt-4 text-red-700">{errorReporte}</p>
          : activo!==true ? <p className="mt-4 text-amber-800">Demo no activa.</p> : (
            <>
              <div className="mt-5 grid gap-3 sm:grid-cols-4">
                {([
                  ["Días programados",totales.programados],
                  ["Con registro",totales.registrados],
                  ["Sin registro",totales.pendientes],
                  ["Tardanzas reportadas",totales.tardanzas],
                ] as [string,number][]).map(([k,v])=>(
                  <div key={k} className="rounded-xl bg-slate-50 p-4">
                    <p className="text-sm text-slate-600">{k}</p>
                    <p className="mt-2 text-2xl font-bold">{v}</p>
                  </div>
                ))}
              </div>
              <div className="mt-5 overflow-x-auto">
                <table className="w-full min-w-[1000px] text-left text-sm">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="p-3">Trabajador</th>
                      <th className="p-3 text-right">Días/semana</th>
                      <th className="p-3 text-right">Programados</th>
                      <th className="p-3 text-right">Registrados</th>
                      <th className="p-3 text-right">Sin registro</th>
                      <th className="p-3 text-right">Inasistencias reportadas</th>
                      <th className="p-3 text-right">Tardanzas / min.</th>
                      <th className="p-3 text-right">Fuera de horario</th>
                      <th className="p-3 text-right">Horas programadas</th>
                    </tr>
                  </thead>
                  <tbody>
                    {resumen.map(r=>(
                      <tr key={r.id_trabajador} className="border-t">
                        <td className="p-3 font-semibold">{r.nombres} {r.apellidos}</td>
                        <td className="p-3 text-right">{r.dias_configurados}</td>
                        <td className="p-3 text-right">{r.dias_programados}</td>
                        <td className="p-3 text-right">{r.dias_con_registro}</td>
                        <td className="p-3 text-right font-semibold">{r.dias_sin_registro}</td>
                        <td className="p-3 text-right">{r.inasistencias_reportadas}</td>
                        <td className="p-3 text-right">{r.tardanzas} / {r.minutos_tardanza}</td>
                        <td className="p-3 text-right">{r.incidencias_fuera_horario}</td>
                        <td className="p-3 text-right">{Number(r.horas_programadas).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-4 text-xs text-slate-600">
                «Sin registro» significa información pendiente, no inasistencia.
                Los permisos, descansos y vacaciones requieren verificación administrativa.
                Ninguna columna determina automáticamente descuentos.
              </p>
            </>
          )}
        </section>
      </div>
    </main>
  );
}

export default function JornadasPage(props:Props) {
  return <Suspense fallback={<main className="p-8">Cargando horarios y asistencias...</main>}>
    <Contenido {...props}/>
  </Suspense>;
}
