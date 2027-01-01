"use client";

import { useEffect, useState } from "react";

type Vista = "inicio" | "personal" | "asistencias" | "planillas" | "boletas" | "alertas" | "conceptos";
const menus: { key: Vista; label: string; icon: string }[] = [
  { key: "inicio", label: "Inicio", icon: "⌂" },
  { key: "personal", label: "Mi personal", icon: "♙" },
  { key: "asistencias", label: "Asistencias", icon: "◷" },
  { key: "planillas", label: "Planillas demo", icon: "▦" },
  { key: "boletas", label: "Boletas", icon: "▣" },
  { key: "alertas", label: "Alertas", icon: "◔" },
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
  { nombre: "Consultar incidencias de asistencia", detalle: "Identifica tardanzas y permisos del mes", tono: "bg-indigo-50 text-brand", simbolo: "◷" },
  { nombre: "Comprender descuentos de pensión", detalle: "Ejemplos explicados de ONP y AFP", tono: "bg-cyan-50 text-cyan-700", simbolo: "▤" },
  { nombre: "Revisar cálculos educativos", detalle: "No autorizan pagos reales", tono: "bg-emerald-50 text-emerald-600", simbolo: "✓" },
];

export default function InteractiveDashboardPreview() {
  const [vista, setVista] = useState<Vista>("inicio");
  const [automatico, setAutomatico] = useState(true);
  const [busqueda, setBusqueda] = useState("");

  // La animación es una representación: nunca consulta datos reales de Supabase.
  useEffect(() => {
    if (typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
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

  function cambiarVista(key: Vista) {
    setVista(key);
    setAutomatico(false);
  }

  const encontrados = personal.filter(p => `${p.nombre} ${p.cargo} ${p.pension}`.toLowerCase().includes(busqueda.toLowerCase()));

  return (
    <div className="relative mx-auto mt-16 max-w-[1150px] rounded-t-[21px] border border-b-0 border-line bg-canvas p-2 shadow-[0_13px_65px_rgba(54,65,125,.10)] sm:mt-20 sm:p-3" id="demostracion" aria-label="Demostración interactiva del panel de PlanillaFácil">
      <div className="overflow-hidden rounded-t-[16px] bg-surface text-left shadow-sm">
        <div className="grid min-h-[490px] grid-cols-1 md:grid-cols-[215px_1fr] lg:grid-cols-[240px_1fr]">
          <aside className="border-b border-line bg-canvas p-4 md:border-b-0 md:border-r md:p-5">
            <div className="mb-3 flex items-center gap-2 text-sm font-extrabold md:mb-8">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-white">P</span>
              Mi empresa <span className="ml-auto text-xs text-muted">⌄</span>
            </div>
            <div className="mb-4 hidden rounded-lg bg-canvas px-3 py-2.5 text-xs text-muted md:block">⌕ &nbsp; Explora la demostración</div>
            <p className="mb-3 hidden px-3 text-[10px] font-bold uppercase tracking-[.14em] text-muted md:block">Espacio de trabajo</p>
            <nav aria-label="Navegación de la demostración" className="flex gap-2 overflow-x-auto pb-1 md:flex-col md:overflow-visible">
              {menus.map(m => (
                <button key={m.key} type="button" onClick={() => cambiarVista(m.key)}
                  aria-pressed={vista === m.key}
                  className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-2.5 text-left text-xs font-semibold transition duration-200 focus-visible:outline-2 focus-visible:outline-brand md:w-full md:gap-3 md:py-3 ${vista === m.key ? "bg-canvas text-brand" : "text-muted hover:bg-canvas"}`}>
                  <span className="w-4 text-center text-base" aria-hidden="true">{m.icon}</span>{m.label}
                </button>
              ))}
            </nav>
            <p className="mt-8 hidden rounded-xl bg-canvas p-3 text-[11px] leading-5 text-muted md:block">Prueba los menús. Solo verás datos inventados.</p>
          </aside>
          <div className="min-w-0 bg-canvas px-4 py-5 sm:px-8 sm:py-8 lg:px-10">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-[.13em] text-muted">Panel interactivo · datos ficticios</span>
              <button type="button" onClick={() => setAutomatico(a => !a)} className="rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] font-semibold text-brand hover:bg-canvas" aria-label={automatico ? "Pausar recorrido automático" : "Reanudar recorrido automático"}>
                {automatico ? "Ⅱ Pausar recorrido" : "▶ Reproducir recorrido"}
              </button>
            </div>
            <div className="relative min-h-[375px]" aria-live="off">
              <div key={vista} className="demo-page-transition">
                {vista === "inicio" && (
                  <>
                    <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">¡Hola! Bienvenido 👋</h2>
                    <p className="mt-2 text-xs text-muted">Aquí tienes un resumen de tus próximos pasos.</p>
                    <div className="mt-7 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
                      <div className="overflow-hidden rounded-xl border border-line bg-surface">
                        <h3 className="border-b border-line px-5 py-4 text-sm font-extrabold">Mis próximos pasos</h3>
                        {notas.map((n, i) => (
                          <button type="button" key={n.nombre} onClick={() => cambiarVista(i === 0 ? "personal" : i === 1 ? "asistencias" : i === 2 ? "conceptos" : "planillas")} className="flex w-full items-center gap-3 border-b border-line px-4 py-3 text-left transition hover:bg-canvas last:border-b-0 sm:px-5">
                            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-lg ${n.tono}`}>{n.simbolo}</span>
                            <span className="min-w-0 flex-1"><span className="block text-[11px] font-bold text-ink sm:text-xs">{n.nombre}</span><span className="mt-1 block text-[10px] text-muted">{n.detalle}</span></span>
                            <span className="text-xs text-muted">›</span>
                          </button>
                        ))}
                      </div>
                      <div className="space-y-3">
                        <button type="button" onClick={() => cambiarVista("planillas")} className="w-full rounded-xl border border-line bg-surface p-5 text-left hover:border-line"><strong className="text-sm">Planilla del periodo</strong><p className="mt-4 rounded-lg bg-canvas px-2 py-4 text-center text-xs text-muted">Simulación pendiente</p></button>
                        <button type="button" onClick={() => cambiarVista("personal")} className="w-full rounded-xl border border-line bg-surface p-5 text-left hover:border-line"><strong className="text-sm">Tu equipo</strong><p className="mt-3 text-xs text-muted">3 colaboradores de ejemplo</p></button>
                        <button type="button" onClick={() => cambiarVista("conceptos")} className="w-full rounded-xl bg-canvas p-5 text-left hover:bg-canvas"><strong className="text-sm text-brand">Aprende paso a paso</strong><p className="mt-2 text-xs text-muted">AFP, ONP y descuentos explicados.</p></button>
                      </div>
                    </div>
                  </>
                )}
                {vista === "personal" && (
                  <>
                    <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Mi personal</h2>
                    <p className="mt-2 text-xs text-muted">Ejemplo de trabajadores registrados.</p>
                    <input aria-label="Buscar trabajadores de ejemplo" type="search" value={busqueda} onChange={e=>setBusqueda(e.target.value)} placeholder="Buscar por nombre, cargo o pensión..." className="mt-6 w-full rounded-xl border border-line bg-surface px-4 py-3 text-xs outline-none focus:border-brand"/>
                    <div className="mt-4 overflow-hidden rounded-xl border border-line bg-surface">
                      {encontrados.length ? encontrados.map((p,i)=>(
                        <div key={p.nombre} className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-4 last:border-0">
                          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-soft text-[11px] font-bold text-brand">{p.initials}</span>
                          <span className="min-w-0 flex-1"><strong className="block text-xs">{p.nombre}</strong><span className="text-[10px] text-muted">{p.cargo}</span></span>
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
                    <p className="mt-2 text-xs text-muted">Observaciones registradas en un periodo ficticio.</p>
                    <div className="mt-7 grid gap-3 sm:grid-cols-3">
                      {[["3","Colaboradores"],["2","Incidencias"],["1","Por revisar"]].map(([n,l])=><div key={l} className="rounded-xl border border-line bg-surface p-5"><strong className="text-2xl text-brand">{n}</strong><p className="mt-2 text-xs text-muted">{l}</p></div>)}
                    </div>
                    <div className="mt-5 overflow-hidden rounded-xl border border-line bg-surface">
                      {incidencias.map(i=><div key={i.persona} className="grid grid-cols-[1fr_auto] items-center gap-3 border-b border-line p-5 last:border-0 sm:grid-cols-[1.4fr_1fr_auto]"><strong className="text-xs">{i.persona}</strong><span className="text-[11px] text-muted">{i.asunto} · {i.fecha}</span><span className="col-span-2 text-[10px] font-bold text-brand sm:col-span-1">{i.estado}</span></div>)}
                    </div>
                  </>
                )}
                {vista === "planillas" && (
                  <>
                    <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Planillas de demostración</h2>
                    <p className="mt-2 text-xs text-muted">Consulta el estado de una simulación. No representa pagos reales.</p>
                    <div className="mt-7 rounded-xl border border-line bg-surface p-6">
                      <div className="flex items-center justify-between gap-3"><strong className="text-sm">Noviembre 2026</strong><span className="rounded-full bg-amber-50 px-3 py-2 text-[10px] font-bold text-amber-700">Faltan datos</span></div>
                      <div className="mt-5 h-2 overflow-hidden rounded-full bg-canvas"><div className="h-full w-[55%] rounded-full bg-brand transition-all duration-700"/></div>
                      <p className="mt-4 text-xs leading-6 text-muted">Antes de simular: revisar la pensión de una persona, asistencia y reglas laborales pendientes.</p>
                      <button type="button" onClick={()=>cambiarVista("conceptos")} className="mt-5 rounded-lg bg-brand-soft px-4 py-3 text-xs font-bold text-brand hover:bg-canvas">Ver requisitos de ejemplo →</button>
                    </div>
                  </>
                )}
                {vista === "boletas" && (
                  <>
                    <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Boletas de pago</h2>
                    <p className="mt-2 text-xs text-muted">Ejemplo de boletas de un periodo ficticio.</p>
                    <div className="mt-6 overflow-hidden rounded-xl border border-line bg-surface">
                      {[["Lucía Paredes","S/ 1,566.00","Abierta"],["Carlos Ramírez","S/ 1,305.00","Enviada"],["Ana Torres","S/ 1,479.00","Emitida"]].map(([n,m,e])=><div key={n} className="flex flex-wrap items-center gap-3 border-b border-line p-5 last:border-0"><strong className="flex-1 text-xs">{n}</strong><span className="text-xs font-semibold">{m}</span><span className="rounded-full bg-brand-soft px-3 py-1 text-[10px] font-bold text-brand">{e}</span></div>)}
                    </div>
                  </>
                )}
                {vista === "alertas" && (
                  <>
                    <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Alertas</h2>
                    <p className="mt-2 text-xs text-muted">Vencimientos de ejemplo.</p>
                    <div className="mt-6 space-y-3">
                      {[["Declaración PLAME","Por vencer"],["Pago de AFP","Pendiente"],["Depósito de CTS","Programada"]].map(([t,e])=><div key={t} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface p-5"><strong className="text-xs">{t}</strong><span className="rounded-full bg-amber-50 px-3 py-1 text-[10px] font-bold text-amber-700">{e}</span></div>)}
                    </div>
                  </>
                )}
                {vista === "conceptos" && (
                  <>
                    <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Conceptos laborales</h2>
                    <p className="mt-2 text-xs text-muted">Ejemplos para aprender antes de revisar una planilla.</p>
                    <div className="mt-6 grid gap-3 sm:grid-cols-2">
                      {[["ONP","Sistema público de pensiones. Revisa el aporte que corresponde al trabajador."],["AFP","Sistema privado de pensiones. Las tasas dependen de las condiciones aplicables."],["EsSalud","Aporte del empleador sujeto a las reglas vigentes."],["Justificaciones","Permisos, descansos y ausencias pueden requerir documentos y revisión."]].map(([title,description])=><div key={title} className="rounded-xl border border-line bg-surface p-5"><strong className="text-sm text-brand">{title}</strong><p className="mt-3 text-xs leading-6 text-muted">{description}</p></div>)}
                    </div>
                  </>
                )}
              </div>
            </div>
            <div className="mt-5 h-1 overflow-hidden rounded-full bg-brand-soft" aria-hidden="true">{automatico && <div key={vista} className="avance h-full bg-brand" />}</div>
            <div className="mt-4 flex items-center justify-center gap-2" aria-label="Navegar entre secciones de la demostración">
              {menus.map(m=><button key={m.key} type="button" onClick={()=>cambiarVista(m.key)} aria-label={`Mostrar ${m.label}`} aria-current={vista===m.key?"step":undefined} className={`h-1.5 min-h-0 rounded-full transition-all duration-300 ${vista===m.key?"w-8 bg-brand":"w-2 bg-canvas hover:bg-canvas"}`} />)}
            </div>
          </div>
        </div>
      </div>
      <style jsx global>{`@keyframes fadeInPanel { from { opacity: 0; transform: translateY(9px); } to { opacity: 1; transform: translateY(0); } } .demo-page-transition { animation: fadeInPanel .45s ease-out both; } @media (prefers-reduced-motion: reduce) { .demo-page-transition { animation: none !important; } }`}</style>
    </div>
  );
}
