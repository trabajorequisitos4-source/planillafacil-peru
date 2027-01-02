import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import PasosMes from "../../components/pasos-mes";
import { createClient } from "../../lib/supabase/server";
import CrearEjemplo from "./crear-ejemplo";
import LogoutButton from "./logout-button";
import StartTrialButton from "./start-trial-button";

const soles = (n: number) => `S/ ${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const PASOS = [
  ["trabajadores", "Registra a tus trabajadores"],
  ["novedades", "Anota las novedades del mes"],
  ["planillas", "Calcula y aprueba la planilla"],
  ["boletas", "Entrega las boletas"],
  ["archivos", "Genera los archivos"],
] as const;

const TAREAS = [
  ["novedades", "Anotar una falta u hora extra", "También bonos y adelantos", "M9 4h6v3H9z M7 5H5v16h14V5h-2 M9 15l6-6"],
  ["trabajadores", "Agregar un trabajador", "O cambiar sus datos", "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M2 21a7 7 0 0 1 14 0 M19 8v6 M16 11h6"],
  ["boletas", "Ver una boleta", "La de cada persona", "M6 2h9l5 5v15H6z M14 2v6h6 M9 13h7 M9 17h7"],
  ["beneficios", "Calcular un beneficio", "Gratificación, CTS o vacaciones", "M3 8h18v5H3z M5 13v8h14v-8 M12 8v13 M12 8C8 8 7 3 12 8c5-5 4 0 0 0"],
  ["alertas", "Revisar mis fechas", "Lo que vence pronto", "M4 5h16v16H4z M4 10h16 M8 3v4 M16 3v4"],
] as const;

type Aviso = { titulo: string; detalle: string; etiqueta?: string; href?: string };

async function DashboardContent() {
  await connection();
  const supabase = await createClient();

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");

  const [invitacionesEmpresa, invitacionesRevision, administrador, asignaciones, prueba] = await Promise.all([
    supabase.rpc("listar_mis_invitaciones_empresa"),
    supabase.from("demo_revisores_autorizados").select("id_demo").eq("id_revisor", user.id).eq("activo", true).is("aceptado_en", null),
    supabase.rpc("es_aprobador_laboral"),
    supabase.from("empresa_usuarios").select("id_empresa").eq("id_usuario", user.id).order("id_empresa", { ascending: true }),
    supabase.from("entornos_demo").select("fecha_vencimiento").eq("id_usuario", user.id).maybeSingle(),
  ]);
  if (asignaciones.error || prueba.error) throw new Error("No se pudo cargar tu panel.");

  const empresa: string | undefined = asignaciones.data?.[0]?.id_empresa;
  const totalEmpresas = asignaciones.data?.length ?? 0;
  const pruebaActiva = !!prueba.data && new Date(prueba.data.fecha_vencimiento).getTime() > new Date().getTime();
  const invitaciones = (invitacionesEmpresa.data?.length ?? 0) + (invitacionesRevision.data?.length ?? 0);

  const hoy = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Lima" }).format(new Date());
  const periodo = `${hoy.slice(0, 7)}-01`;
  const mes = new Intl.DateTimeFormat("es-PE", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(periodo)).replace(" de ", " ");

  let nombre = "";
  let trabajadores = 0;
  let planilla: { id_planilla: string; estado: string; total_ingresos: number; total_descuentos: number; total_neto: number; total_aportes: number } | null = null;
  const listos: string[] = [];
  const avisos: Aviso[] = [];
  let incompleto = false;

  if (empresa) {
    const [datos, equipo, novedades, planillas, boletas, archivos, alertas] = await Promise.all([
      supabase.from("empresas").select("razon_social").eq("id_empresa", empresa).maybeSingle(),
      supabase.from("trabajadores").select("id_trabajador", { count: "exact", head: true }).eq("id_empresa", empresa).eq("estado", "ACTIVO"),
      supabase.from("novedades").select("id_novedad", { count: "exact", head: true }).eq("id_empresa", empresa).eq("periodo", periodo).eq("estado", "VIGENTE"),
      supabase.from("planillas").select("id_planilla,estado,total_ingresos,total_descuentos,total_neto,total_aportes").eq("id_empresa", empresa).eq("periodo", periodo).limit(1),
      supabase.from("boletas").select("id_boleta", { count: "exact", head: true }).eq("id_empresa", empresa).eq("periodo", periodo).neq("estado", "ANULADA"),
      supabase.from("exportaciones").select("id_planilla,planillas!inner(periodo)", { count: "exact", head: true }).eq("id_empresa", empresa).eq("estado", "VIGENTE").eq("planillas.periodo", periodo),
      supabase.from("alertas").select("tipo_evento,descripcion,fecha_limite").eq("id_empresa", empresa).eq("estado", "PENDIENTE").order("fecha_limite").limit(3),
    ]);
    incompleto = [datos, equipo, novedades, planillas, boletas, archivos, alertas].some(r => r.error);
    nombre = datos.data?.razon_social ?? "";
    trabajadores = equipo.count ?? 0;
    planilla = planillas.data?.[0] ?? null;
    if (trabajadores > 0) listos.push("trabajadores");
    if ((novedades.count ?? 0) > 0 || planilla) listos.push("novedades");
    if (planilla && planilla.estado !== "BORRADOR") listos.push("planillas");
    if ((boletas.count ?? 0) > 0) listos.push("boletas");
    if ((archivos.count ?? 0) > 0) listos.push("archivos");
    for (const a of alertas.data ?? []) {
      avisos.push({ titulo: a.descripcion || a.tipo_evento.replace("_", " "), detalle: `Hasta el ${a.fecha_limite.split("-").reverse().join("/")}.`, etiqueta: a.fecha_limite < hoy ? "Vencido" : "Pendiente", href: `/empresas/${empresa}/alertas` });
    }
  }

  if (invitaciones > 0) avisos.unshift({ titulo: "Tienes invitaciones", detalle: `${invitaciones} por responder.`, etiqueta: "Por responder", href: "/mis-invitaciones" });
  // Fechas generales; la de SUNAT es referencial y depende del RUC.
  if (hoy <= "2027-01-25") avisos.push({ titulo: "Declaración mensual", detalle: "Las fechas empiezan el 18/01/2027. La tuya depende de tu RUC." });
  if (hoy <= "2027-05-15") avisos.push({ titulo: "Depósito de CTS", detalle: `Hasta el 15/05/2027. Faltan ${Math.round((Date.parse("2027-05-15") - Date.parse(hoy)) / 86400000)} días.` });

  const indice = PASOS.findIndex(([ruta]) => !listos.includes(ruta));
  const siguiente = PASOS[indice];
  const ir = (ruta: string) => (empresa ? `/empresas/${empresa}/${ruta}` : "#siguiente");
  const tarjeta = "rounded-2xl border border-line bg-surface";

  return (
    <main className="min-h-screen bg-canvas text-ink">
      <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-8 sm:px-6 sm:py-12">
        <header className="entra">
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">¿Qué deseas hacer hoy?</h1>
          <p className="mt-2 text-base text-muted sm:text-lg">
            {empresa ? `Estás trabajando con ${nombre || "tu empresa"}.` : "Primero crea tu empresa. Después se abren todas las opciones."}
            {totalEmpresas > 1 && <Link href="/empresas" className="ml-2 font-semibold text-brand underline">Cambiar</Link>}
          </p>
        </header>

        <section aria-labelledby="siguiente" className={`sube overflow-hidden ${tarjeta}`}>
          <div className="zona-indigo flex flex-col gap-5 bg-portada p-5 text-white sm:flex-row sm:items-center sm:justify-between sm:p-7">
            <div>
              <p className="font-medium text-portada-suave">{siguiente ? `Siguiente paso: ${indice + 1} de 5` : "5 de 5 listos"}</p>
              <h2 id="siguiente" className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">{!empresa ? "Crea tu empresa para empezar" : siguiente ? siguiente[1] : "Tu mes está completo"}</h2>
            </div>
            {!empresa ? <CrearEjemplo /> : <Link href={ir(siguiente?.[0] ?? "panel")} className="brillo inline-flex h-13 items-center self-start rounded-xl bg-white px-7 py-3.5 font-semibold text-[#3f46b8] transition hover:scale-105 sm:self-auto">Continuar →</Link>}
          </div>
          <div className="px-1 py-5 sm:p-7"><PasosMes empresa={empresa} actual={siguiente?.[0]} listos={listos} /></div>
        </section>

        {incompleto && <p role="alert" className="rounded-xl bg-alerta-fondo p-4 text-sm text-alerta">No se pudieron cargar todos los datos de tu empresa. Actualiza la página.</p>}

        <div className="grid items-start gap-8 lg:grid-cols-[1.5fr_1fr]">
          <section aria-labelledby="tareas">
            <h2 id="tareas" className="mb-3 text-xl font-bold">También puedes</h2>
            <ul className={`divide-y divide-line overflow-hidden ${tarjeta}`}>
              {TAREAS.map(([ruta, titulo, detalle, icono], i) => (
                <li key={ruta} className="entra" style={{ animationDelay: `${i * 0.07}s` }}>
                  <Link href={ir(ruta)} className="group flex items-center gap-4 p-4 transition-colors hover:bg-brand-soft sm:px-6">
                    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6 shrink-0 text-brand transition-transform group-hover:scale-125" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={icono} /></svg>
                    <span className="min-w-0 flex-1"><span className="block font-bold">{titulo}</span><span className="text-sm text-muted">{detalle}</span></span>
                    <span aria-hidden="true" className="transition-transform group-hover:translate-x-2">→</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <div className="grid gap-8">
            <section id="pendientes" aria-labelledby="avisos">
              <div className="mb-3 flex items-center justify-between">
                <h2 id="avisos" className="text-xl font-bold">Avisos</h2>
                <Link href={ir("alertas")} className="text-sm font-semibold text-brand underline">Ver todos</Link>
              </div>
              <ul className={`divide-y divide-line px-5 ${tarjeta}`}>
                {avisos.length === 0 && <li className="py-4 text-muted">No tienes avisos.</li>}
                {avisos.map(a => (
                  <li key={a.titulo + a.detalle} className="flex items-start justify-between gap-3 py-4">
                    <div><p className="font-bold">{a.href ? <Link href={a.href} className="hover:text-brand hover:underline">{a.titulo}</Link> : a.titulo}</p><p className="text-sm text-muted">{a.detalle}</p></div>
                    {a.etiqueta && <span className="whitespace-nowrap rounded-full bg-alerta-fondo px-2.5 py-1 text-xs font-semibold text-alerta">{a.etiqueta}</span>}
                  </li>
                ))}
              </ul>
            </section>

            <section aria-labelledby="resumen">
              <h2 id="resumen" className="mb-3 text-xl font-bold">Resumen de {mes}</h2>
              <div className={`p-5 sm:p-6 ${tarjeta}`}>
                <p className="text-muted">{trabajadores} {trabajadores === 1 ? "trabajador" : "trabajadores"}{planilla ? " reciben" : ""}</p>
                <p className="salta text-4xl font-extrabold">{planilla ? soles(Number(planilla.total_neto)) : "—"}</p>
                <dl className="mt-3 divide-y divide-line border-t border-line">
                  {[
                    ["Descuentos", planilla ? soles(Number(planilla.total_descuentos)) : "—"],
                    ["Costo para la empresa", planilla ? soles(Number(planilla.total_ingresos) + Number(planilla.total_aportes)) : "—"],
                    ["Pasos listos", `${listos.length} de 5`],
                  ].map(([k, v]) => <div key={k} className="flex justify-between gap-3 py-2.5"><dt>{k}</dt><dd className="font-bold">{v}</dd></div>)}
                </dl>
                <p className="mt-3 text-sm text-muted">{!planilla ? "Aún no calculas la planilla de este mes." : planilla.estado === "BORRADOR" ? "Puede cambiar hasta que apruebes la planilla." : "Planilla aprobada."}</p>
              </div>
            </section>
          </div>
        </div>

        <details id="cuenta" className={tarjeta}>
          <summary className="cursor-pointer rounded-2xl p-5 font-semibold">Mi cuenta y práctica{invitaciones > 0 ? ` (${invitaciones})` : ""}</summary>
          <div className="space-y-4 border-t border-line p-5 text-sm">
            <p className="break-all text-muted">Cuenta activa: {user.email}</p>
            <div className="flex flex-wrap items-center gap-3">
              <Link href="/cuenta/seguridad" className="rounded-xl border border-line px-4 py-3 font-semibold">Seguridad</Link>
              <Link href="/mis-invitaciones" className="rounded-xl border border-line px-4 py-3 font-semibold">Invitaciones</Link>
              <Link href="/demo/preparar-planilla" className="rounded-xl border border-line px-4 py-3 font-semibold">Practicar con datos ficticios</Link>
              <Link href="/demo/trabajadores" className="rounded-xl border border-line px-4 py-3 font-semibold">Personal de práctica</Link>
              {administrador.data === true && <Link href="/admin/parametros" className="rounded-xl border border-line px-4 py-3 font-semibold">Tasas ONP y AFP</Link>}
              <LogoutButton />
            </div>
            {!prueba.data ? <div id="activar-demo"><p>Activa 14 días de práctica con datos ficticios.</p><StartTrialButton /></div>
              : <p className="text-muted">{pruebaActiva ? "Demostración de práctica activa." : "La demostración de práctica venció: solo lectura."}</p>}
          </div>
        </details>
      </div>
    </main>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-canvas p-8"><p role="status" className="text-muted">Cargando tu panel…</p></main>}>
      <DashboardContent />
    </Suspense>
  );
}
