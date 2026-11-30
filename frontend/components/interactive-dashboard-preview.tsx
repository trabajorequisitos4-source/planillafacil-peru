"use client";

import { useEffect, useState } from "react";

type Vista = "inicio" | "personal" | "asistencias" | "planillas" | "conceptos";
const menus: { key: Vista; label: string; icon: string }[] = [
  { key: "inicio", label: "Inicio", icon: "⌂" },
  { key: "personal", label: "Mi personal", icon: "♙" },
  { key: "asistencias", label: "Asistencias", icon: "◷" },
  { key: "planillas", label: "Planillas demo", icon: "▦" },
  { key: "conceptos", label: "Conceptos laborales", icon: "▤" },
];
const personal = [
  { nombre: "Lucía Paredes", cargo: "Administración", pension: "ONP", sueldo: "S/ 1,800", initials: "LP" },
  { nombre: "Carlos Ramírez", cargo: "Operaciones", pension: "AFP", sueldo: "S/ 1,500", initials: "CR" },
  { nombre: "Ana Torres", cargo: "Asistente", pension: "Por revisar", sueldo: "S/ 1,700", initials: "AT" },
];
const incidencias = [
  { persona: "Carlos Ramírez", asunto: "Tardanza", fecha: "12 nov", estado: "Por revisar" },
  { persona: "Lucía Paredes", asunto: "Permiso", fecha: "15 nov", estado: "Registrado" },
];
const notas = [
  { nombre: "Revisar información del personal", detalle: "Confirma los datos antes de simular una planilla", tono: "bg-rose-50 text-rose-600", simbolo: "◎" },
  { nombre: "Consultar incidencias de asistencia", detalle: "Identifica tardanzas y permisos del mes", tono: "bg-indigo-50 text-indigo-600", simbolo: "◷" },
  { nombre: "Comprender descuentos de pensión", detalle: "Ejemplos explicados de ONP y AFP", tono: "bg-cyan-50 text-cyan-700", simbolo: "▤" },
  { nombre: "Revisar cálculos educativos", detalle: "No autorizan pagos reales", tono: "bg-emerald-50 text-emerald-600", simbolo: "✓" },
];

export default function InteractiveDashboardPreview() {
  const [vista, setVista] = useState<Vista>("inicio");
  const [automatico, setAutomatico] = useState(true);
  const [cargando, setCargando] = useState(false);
  const [busqueda, setBusqueda] = useState("");

  // La animación es una representación: nunca consulta datos reales de Supabase.
  useEffect(() => {
    if (typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setAutomatico(false);
      return;
    }
    if (!automatico) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      setVista(actual => {
        const i = menus.findIndex(x => x.key === actual);
        return menus[(i + 1) % menus.length].key;
      });
    }, 5200);
    return () => window.clearInterval(id);
  }, [automatico]);

  useEffect(() => {
    setCargando(true);
    const id = window.setTimeout(() => setCargando(false), 420);
    return () => window.clearTimeout(id);
  }, [vista]);

  function cambiarVista(key: Vista) {
    setVista(key);
    setAutomatico(false);
  }

  const encontrados = personal.filter(p => `${p.nombre} ${p.cargo} ${p.pension}`.toLowerCase().includes(busqueda.toLowerCase()));

  return (
    <div className="relative mx-auto mt-16 max-w-[1150px] rounded-t-[21px] border border-b-0 border-[#eaecf2] bg-[#fafbff] p-2 shadow-[0_13px_65px_rgba(54,65,125,.10)] sm:mt-20 sm:p-3" id="demostracion" aria-label="Demostración interactiva del panel de PlanillaFácil">
      <div className="overflow-hidden rounded-t-[16px] bg-white text-left shadow-sm">
        <div className="grid min-h-[490px] grid-cols-1 md:grid-cols-[215px_1fr] lg:grid-cols-[240px_1fr]">
          <aside className="border-b border-[#eceef4] bg-[#fcfcfe] p-4 md:border-b-0 md:border-r md:p-5">
            <div className="mb-3 flex items-center gap-2 text-sm font-extrabold md:mb-8">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#4a55db] text-white">P</span>
              Mi empresa <span className="ml-auto text-xs text-[#8d92aa]">⌄</span>
            </div>
            <div className="mb-4 hidden rounded-lg bg-[#f4f5fa] px-3 py-2.5 text-xs text-[#9fa4ae] md:block">⌕ &nbsp; Explora la demostración</div>
            <p className="mb-3 hidden px-3 text-[10px] font-bold uppercase tracking-[.14em] text-[#a0a4b0] md:block">Espacio de trabajo</p>
            <nav aria-label="Navegación de la demostración" className="flex gap-2 overflow-x-auto pb-1 md:flex-col md:overflow-visible">
              {menus.map(m => (
                <button key={m.key} type="button" onClick={() => cambiarVista(m.key)}
                  aria-pressed={vista === m.key}
                  className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-2.5 text-left text-xs font-semibold transition duration-200 focus-visible:outline-2 focus-visible:outline-[#4a55db] md:w-full md:gap-3 md:py-3 ${vista === m.key ? "bg-[#efefff] text-[#4752d0]" : "text-[#646a78] hover:bg-[#f1f2f8]"}`}>
                  <span className="w-4 text-center text-base" aria-hidden="true">{m.icon}</span>{m.label}
                </button>
              ))}
            </nav>
            <p className="mt-8 hidden rounded-xl bg-[#f3f4fc] p-3 text-[11px] leading-5 text-[#777f98] md:block">Prueba los menús. Solo verás datos inventados.</p>
          </aside>
          <div className="min-w-0 bg-[#f8f9fd] px-4 py-5 sm:px-8 sm:py-8 lg:px-10">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-[.13em] text-[#8d93a5]">Panel interactivo · datos ficticios</span>
              <button type="button" onClick={() => setAutomatico(a => !a)} className="rounded-full border border-[#e0e3ee] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#545ec0] hover:bg-[#efefff]" aria-label={automatico ? "Pausar recorrido automático" : "Reanudar recorrido automático"}>
                {automatico ? "Ⅱ Pausar recorrido" : "▶ Reproducir recorrido"}
              </button>
            </div>
            <div className="relative min-h-[375px]" aria-live="off">
              {cargando && (
                <div className="pointer-events-none absolute right-0 top-0 z-10 flex items-center gap-2 rounded-full bg-[#eef0ff] px-3 py-1.5 text-[10px] font-semibold text-[#4a55db]" role="status">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-[#4a55db]" /> Consultando ejemplo...
                </div>
              )}
              <div key={vista} className="demo-page-transition">
                {vista === "inicio" && (
                  <>
                    <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">¡Hola! Bienvenido 👋</h2>
                    <p className="mt-2 text-xs text-[#7b8190]">Aquí tienes un resumen de tus próximos pasos.</p>
                    <div className="mt-7 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
                      <div className="overflow-hidden rounded-xl border border-[#ebedf4] bg-white">
                        <h3 className="border-b border-[#eef0f4] px-5 py-4 text-sm font-extrabold">Mis próximos pasos</h3>
                        {notas.map((n, i) => (
                          <button type="button" key={n.nombre} onClick={() => cambiarVista(i === 0 ? "personal" : i === 1 ? "asistencias" : i === 2 ? "conceptos" : "planillas")} className="flex w-full items-center gap-3 border-b border-[#f0f1f6] px-4 py-3 text-left transition hover:bg-[#fafbff] last:border-b-0 sm:px-5">
                            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-lg ${n.tono}`}>{n.simbolo}</span>
                            <span className="min-w-0 flex-1"><span className="block text-[11px] font-bold text-[#303440] sm:text-xs">{n.nombre}</span><span className="mt-1 block text-[10px] text-[#9196a3]">{n.detalle}</span></span>
                            <span className="text-xs text-[#8d93a5]">›</span>
                          </button>
                        ))}
                      </div>
                      <div className="space-y-3">
                        <button type="button" onClick={() => cambiarVista("planillas")} className="w-full rounded-xl border border-[#ebedf4] bg-white p-5 text-left hover:border-[#b8bdf1]"><strong className="text-sm">Planilla del periodo</strong><p className="mt-4 rounded-lg bg-[#f8f9fd] px-2 py-4 text-center text-xs text-[#7d8392]">Simulación pendiente</p></button>
                        <button type="button" onClick={() => cambiarVista("personal")} className="w-full rounded-xl border border-[#ebedf4] bg-white p-5 text-left hover:border-[#b8bdf1]"><strong className="text-sm">Tu equipo</strong><p className="mt-3 text-xs text-[#858c9b]">3 colaboradores de ejemplo</p></button>
                        <button type="button" onClick={() => cambiarVista("conceptos")} className="w-full rounded-xl bg-[#f1f2ff] p-5 text-left hover:bg-[#e9ebff]"><strong className="text-sm text-[#444ebc]">Aprende paso a paso</strong><p className="mt-2 text-xs text-[#777e98]">AFP, ONP y descuentos explicados.</p></button>
                      </div>
                    </div>
                  </>
                )}
                {vista === "personal" && (
                  <>
                    <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Mi personal</h2>
                    <p className="mt-2 text-xs text-[#7b8190]">Ejemplo de trabajadores registrados.</p>
                    <input aria-label="Buscar trabajadores de ejemplo" type="search" value={busqueda} onChange={e=>setBusqueda(e.target.value)} placeholder="Buscar por nombre, cargo o pensión..." className="mt-6 w-full rounded-xl border border-[#e3e6ef] bg-white px-4 py-3 text-xs outline-none focus:border-[#4a55db]"/>
                    <div className="mt-4 overflow-hidden rounded-xl border border-[#ebedf4] bg-white">
                      {encontrados.length ? encontrados.map((p,i)=>(
                        <div key={p.nombre} className="flex flex-wrap items-center gap-3 border-b border-[#eef0f4] px-4 py-4 last:border-0">
                          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#eef0ff] text-[11px] font-bold text-[#535ed1]">{p.initials}</span>
                          <span className="min-w-0 flex-1"><strong className="block text-xs">{p.nombre}</strong><span className="text-[10px] text-[#8b91a1]">{p.cargo}</span></span>
                          <span className="text-xs font-semibold">{p.sueldo}</span>
                          <span className={`rounded-full px-3 py-1 text-[10px] font-bold ${i === 2 ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"}`}>{p.pension}</span>
                        </div>
                      )):<p className="p-6 text-center text-xs text-slate-500">No hay coincidencias.</p>}
                    </div>
                  </>
                )}
                {vista === "asistencias" && (
                  <>
                    <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Control de asistencias</h2>
                    <p className="mt-2 text-xs text-[#7b8190]">Observaciones registradas en un periodo ficticio.</p>
                    <div className="mt-7 grid gap-3 sm:grid-cols-3">
                      {[["3","Colaboradores"],["2","Incidencias"],["1","Por revisar"]].map(([n,l])=><div key={l} className="rounded-xl border border-[#ebedf4] bg-white p-5"><strong className="text-2xl text-[#4a55db]">{n}</strong><p className="mt-2 text-xs text-[#7b8190]">{l}</p></div>)}
                    </div>
                    <div className="mt-5 overflow-hidden rounded-xl border border-[#ebedf4] bg-white">
                      {incidencias.map(i=><div key={i.persona} className="grid grid-cols-[1fr_auto] items-center gap-3 border-b border-[#eef0f4] p-5 last:border-0 sm:grid-cols-[1.4fr_1fr_auto]"><strong className="text-xs">{i.persona}</strong><span className="text-[11px] text-[#7b8190]">{i.asunto} · {i.fecha}</span><span className="col-span-2 text-[10px] font-bold text-[#a66d21] sm:col-span-1">{i.estado}</span></div>)}
                    </div>
                  </>
                )}
                {vista === "planillas" && (
                  <>
                    <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Planillas de demostración</h2>
                    <p className="mt-2 text-xs text-[#7b8190]">Consulta el estado de una simulación. No representa pagos reales.</p>
                    <div className="mt-7 rounded-xl border border-[#ebedf4] bg-white p-6">
                      <div className="flex items-center justify-between gap-3"><strong className="text-sm">Noviembre 2026</strong><span className="rounded-full bg-amber-50 px-3 py-2 text-[10px] font-bold text-amber-700">Faltan datos</span></div>
                      <div className="mt-5 h-2 overflow-hidden rounded-full bg-[#eef0fb]"><div className="h-full w-[55%] rounded-full bg-[#4a55db] transition-all duration-700"/></div>
                      <p className="mt-4 text-xs leading-6 text-[#6d7385]">Antes de simular: revisar la pensión de una persona, asistencia y reglas laborales pendientes.</p>
                      <button type="button" onClick={()=>cambiarVista("conceptos")} className="mt-5 rounded-lg bg-[#eef0ff] px-4 py-3 text-xs font-bold text-[#4a55db] hover:bg-[#e5e8ff]">Ver requisitos de ejemplo →</button>
                    </div>
                  </>
                )}
                {vista === "conceptos" && (
                  <>
                    <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Conceptos laborales</h2>
                    <p className="mt-2 text-xs text-[#7b8190]">Ejemplos para aprender antes de revisar una planilla.</p>
                    <div className="mt-6 grid gap-3 sm:grid-cols-2">
                      {[["ONP","Sistema público de pensiones. Revisa el aporte que corresponde al trabajador."],["AFP","Sistema privado de pensiones. Las tasas dependen de las condiciones aplicables."],["EsSalud","Aporte del empleador sujeto a las reglas vigentes."],["Justificaciones","Permisos, descansos y ausencias pueden requerir documentos y revisión."]].map(([title,description])=><div key={title} className="rounded-xl border border-[#ebedf4] bg-white p-5"><strong className="text-sm text-[#4a55db]">{title}</strong><p className="mt-3 text-xs leading-6 text-[#747b8b]">{description}</p></div>)}
                    </div>
                  </>
                )}
              </div>
            </div>
            <div className="mt-5 flex items-center justify-center gap-2" aria-label="Navegar entre secciones de la demostración">
              {menus.map(m=><button key={m.key} type="button" onClick={()=>cambiarVista(m.key)} aria-label={`Mostrar ${m.label}`} aria-current={vista===m.key?"step":undefined} className={`h-1.5 rounded-full transition-all duration-300 ${vista===m.key?"w-8 bg-[#4a55db]":"w-2 bg-[#ced3e5] hover:bg-[#9299ce]"}`} />)}
            </div>
          </div>
        </div>
      </div>
      <style jsx global>{`@keyframes fadeInPanel { from { opacity: 0; transform: translateY(9px); } to { opacity: 1; transform: translateY(0); } } .demo-page-transition { animation: fadeInPanel .45s ease-out both; } @media (prefers-reduced-motion: reduce) { .demo-page-transition { animation: none !important; } }`}</style>
    </div>
  );
}
