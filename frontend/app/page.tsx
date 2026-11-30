import Link from "next/link";

const tareas = [
  { icono: "◉", color: "bg-[#fff1ef] text-[#c96557]", titulo: "Revisar información del personal", detalle: "Confirma los datos antes de simular una planilla", tiempo: "Hoy" },
  { icono: "◷", color: "bg-[#eef0ff] text-[#4c5ce6]", titulo: "Consultar incidencias de asistencia", detalle: "Identifica tardanzas y permisos del mes", tiempo: "Hoy" },
  { icono: "▤", color: "bg-[#e6f7fb] text-[#1498ac]", titulo: "Comprender los descuentos de pensión", detalle: "Explora ejemplos de ONP y AFP", tiempo: "Práctica" },
  { icono: "✓", color: "bg-[#eef8ee] text-[#398452]", titulo: "Revisar cálculos educativos", detalle: "Los resultados no autorizan pagos reales", tiempo: "Demo" },
];

const secciones = [
  { icono: "⌂", titulo: "Inicio", actual: true },
  { icono: "♙", titulo: "Mi personal", actual: false },
  { icono: "◷", titulo: "Asistencias", actual: false },
  { icono: "▦", titulo: "Planillas demo", actual: false },
  { icono: "▤", titulo: "Conceptos laborales", actual: false },
  { icono: "?", titulo: "Ayuda", actual: false },
];

export default function Home() {
  return (
    <main className="min-h-screen bg-[#eef0f3] px-3 py-4 text-[#171923] sm:px-6 sm:py-8 lg:px-10">
      <div className="mx-auto max-w-[1400px] overflow-hidden rounded-[22px] border border-[#d8dce4] bg-white shadow-[0_25px_75px_rgba(25,36,61,0.07)]">
        <header className="flex min-h-[76px] items-center justify-between gap-3 border-b border-[#eceef2] px-5 sm:px-9 lg:px-16">
          <Link href="/" aria-label="PlanillaFácil Perú — Inicio" className="flex items-center gap-2.5 font-black tracking-[-0.04em]">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#4a55db] text-xl italic text-white shadow-sm">P</span>
            <span className="text-lg sm:text-xl">PlanillaFácil<span className="text-[#4a55db]">.</span></span>
          </Link>
          <nav aria-label="Menú principal" className="hidden items-center gap-8 text-[13px] font-medium text-[#292d38] lg:flex">
            <a href="#funciones" className="hover:text-[#4a55db]">Plataforma</a>
            <a href="#ventajas" className="hover:text-[#4a55db]">Beneficios</a>
            <a href="#demostracion" className="hover:text-[#4a55db]">Demostración</a>
            <a href="#preguntas" className="hover:text-[#4a55db]">Preguntas frecuentes</a>
          </nav>
          <div className="flex items-center gap-3 sm:gap-6">
            <Link href="/login" className="text-xs font-semibold text-[#3e49b3] hover:underline sm:text-sm">Ingresar</Link>
            <Link href="/login" className="rounded-[11px] bg-[#4a55db] px-4 py-3 text-xs font-bold text-white shadow-sm transition hover:bg-[#3943bf] sm:px-6 sm:text-sm">Probar la demo</Link>
          </div>
        </header>

        <section className="relative isolate overflow-hidden px-5 pb-0 pt-20 text-center sm:px-9 sm:pt-28" aria-labelledby="portada-titulo">
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-[10%] top-[85px] -z-10 h-[380px] opacity-40" style={{backgroundImage:"radial-gradient(#bec6f4 1.4px, transparent 1.4px)",backgroundSize:"13px 13px",maskImage:"radial-gradient(ellipse at center, black 12%, transparent 72%)"}}/>
          <p className="mx-auto mb-7 w-fit rounded-full border border-[#e5e6f0] bg-white/95 px-3 py-1.5 text-xs font-semibold text-[#5159b3] shadow-sm">
            <span className="mr-2 rounded-full bg-[#4a55db] px-2 py-0.5 text-[10px] text-white">DEMO</span>
            Pensado para empresas en Perú <span aria-hidden="true">🇵🇪</span>
          </p>
          <h1 id="portada-titulo" className="mx-auto max-w-[950px] text-[clamp(2.7rem,5.8vw,5.6rem)] font-extrabold leading-[1.10] tracking-[-0.062em]">
            Tu planilla, <span className="text-[#4a55db]">más sencilla.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-[680px] text-base leading-7 text-[#636776] sm:text-lg sm:leading-8">
            Organiza a tu personal, revisa asistencias y entiende los conceptos laborales de manera clara. Explora PlanillaFácil con datos ficticios y cálculos de demostración.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link href="/login" className="rounded-xl bg-[#4a55db] px-7 py-4 text-sm font-bold text-white shadow-[0_10px_25px_rgba(74,85,219,.2)] transition hover:bg-[#3943bf]">Comenzar demostración</Link>
            <a href="#demostracion" className="rounded-xl border border-[#d8dbe4] bg-white px-7 py-4 text-sm font-semibold text-[#343949] transition hover:border-[#4a55db]">Conocer la plataforma</a>
          </div>
          <p className="mt-3 text-xs text-[#8b8e9c]">Acceso con cuenta autorizada · Sin pagos laborales reales</p>

          <div id="demostracion" className="relative mx-auto mt-16 max-w-[1150px] rounded-t-[21px] border border-b-0 border-[#eaecf2] bg-[#fafbff] p-2 shadow-[0_13px_65px_rgba(54,65,125,.10)] sm:mt-20 sm:p-3">
            <div className="overflow-hidden rounded-t-[16px] bg-white text-left shadow-sm">
              <div className="grid min-h-[420px] grid-cols-1 md:grid-cols-[215px_1fr] lg:min-h-[520px] lg:grid-cols-[240px_1fr]">
                <aside className="hidden border-r border-[#ecedf4] bg-[#fcfcfe] p-5 md:block">
                  <div className="mb-8 flex items-center gap-2 text-[14px] font-extrabold"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#4a55db] text-white">P</span> Mi empresa <span className="ml-auto text-xs text-[#9ba0ac]">⌄</span></div>
                  <div className="mb-5 rounded-lg bg-[#f4f5fa] px-3 py-2.5 text-xs text-[#9fa4ae]">⌕ &nbsp; Buscar</div>
                  <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[.14em] text-[#a0a4b0]">Espacio de trabajo</p>
                  <div className="space-y-1">
                    {secciones.map(s=><div key={s.titulo} className={`flex items-center gap-3 rounded-lg px-3 py-3 text-xs font-semibold ${s.actual?"bg-[#efefff] text-[#4752d0]":"text-[#646a78]"}`}><span className="w-4 text-center text-base">{s.icono}</span>{s.titulo}</div>)}
                  </div>
                  <p className="mt-9 rounded-xl bg-[#f3f4fc] p-3 text-[11px] leading-5 text-[#777f98]">Vista ilustrativa. No representa una planilla real.</p>
                </aside>
                <div className="bg-[#f8f9fd] px-4 py-5 sm:px-8 sm:py-8 lg:px-10">
                  <div className="mb-7 flex items-start justify-between gap-4">
                    <div><span className="text-[10px] font-bold uppercase tracking-[.13em] text-[#8d93a5]">Panel de demostración</span><h2 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">¡Hola! Bienvenido 👋</h2><p className="mt-2 text-xs text-[#7b8190]">Aquí tienes un resumen de tus próximos pasos.</p></div>
                    <span className="hidden rounded-full border border-[#e5e8f0] bg-white px-3 py-2 text-xs text-[#7c8395] sm:block">○ &nbsp; Ayuda</span>
                  </div>
                  <div className="grid gap-5 lg:grid-cols-[1.65fr_1fr]">
                    <div className="min-w-0 overflow-hidden rounded-xl border border-[#ebedf4] bg-white">
                      <div className="border-b border-[#eef0f4] px-5 py-4 text-sm font-extrabold">Mis próximos pasos</div>
                      {tareas.map(t=><div key={t.titulo} className="flex items-center gap-3 border-b border-[#f0f1f6] px-4 py-4 last:border-b-0 sm:px-5"><span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-lg ${t.color}`}>{t.icono}</span><div className="min-w-0 flex-1"><p className="text-[11px] font-bold leading-5 text-[#303440] sm:text-xs">{t.titulo}</p><p className="mt-0.5 text-[10px] leading-4 text-[#9196a3]">{t.detalle}</p></div><span className="hidden shrink-0 text-[10px] text-[#adb0bc] sm:block">{t.tiempo}</span></div>)}
                    </div>
                    <div className="space-y-4">
                      <div className="rounded-xl border border-[#ebedf4] bg-white p-5"><h3 className="text-sm font-extrabold">Planilla del periodo</h3><p className="mt-4 rounded-lg bg-[#f8f9fd] px-4 py-5 text-center text-xs text-[#7d8392]">Sin planillas oficiales generadas</p></div>
                      <div className="rounded-xl border border-[#ebedf4] bg-white p-5"><h3 className="text-sm font-extrabold">Tu equipo</h3><p className="mt-4 text-xs font-semibold">● &nbsp; Personal de ejemplo</p><p className="mt-2 text-[11px] text-[#8e93a1]">Explora trabajadores ficticios.</p></div>
                      <div className="rounded-xl border border-[#ebedf4] bg-[#f1f2ff] p-5"><h3 className="text-sm font-bold text-[#444ebc]">Aprende paso a paso</h3><p className="mt-2 text-xs leading-5 text-[#777e98]">Conceptos de AFP, ONP y asistencia explicados sin tecnicismos.</p></div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
        <section id="funciones" className="bg-white px-6 pb-24 pt-24 sm:px-12 lg:px-20">
          <div className="mx-auto max-w-[1150px]"><p className="text-xs font-extrabold uppercase tracking-[.16em] text-[#4a55db]">La plataforma</p><h2 className="mt-4 max-w-2xl text-3xl font-extrabold tracking-tight sm:text-5xl">Una experiencia más clara para tu equipo.</h2>
            <div id="ventajas" className="mt-12 grid gap-4 md:grid-cols-3">
              {[["01","Personal organizado","Consulta y registra colaboradores ficticios de forma sencilla."],["02","Asistencia a la vista","Explora horarios, tardanzas, permisos y sus revisiones."],["03","Cálculos explicados","Comprende simulaciones educativas de ONP, AFP y remuneraciones."]].map(([n,title,desc])=><article key={n} className="rounded-2xl border border-[#e7e9f2] bg-[#fafbfe] p-7"><span className="text-xs font-black text-[#4a55db]">{n}</span><h3 className="mt-7 text-xl font-bold">{title}</h3><p className="mt-3 text-sm leading-7 text-[#717786]">{desc}</p></article>)}
            </div>
          </div>
        </section>
        <section id="preguntas" className="border-t border-[#eceef3] px-6 py-16 sm:px-12 lg:px-20"><div className="mx-auto max-w-[1150px]"><h2 className="text-3xl font-extrabold tracking-tight">Preguntas frecuentes</h2><div className="mt-8 grid gap-5 md:grid-cols-2"><div className="rounded-xl bg-[#f8f9fd] p-6"><h3 className="font-bold">¿Puedo pagar sueldos reales desde aquí?</h3><p className="mt-3 text-sm leading-6 text-[#737989]">Todavía no. Esta versión sirve para demostraciones y aprendizaje; sus resultados no autorizan pagos ni declaraciones.</p></div><div className="rounded-xl bg-[#f8f9fd] p-6"><h3 className="font-bold">¿Necesito conocimientos contables?</h3><p className="mt-3 text-sm leading-6 text-[#737989]">No. La experiencia está diseñada para acompañarte paso a paso con términos fáciles de entender.</p></div></div></div></section>
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[#eceef3] px-6 py-8 text-xs text-[#808594] sm:px-12 lg:px-20"><strong className="text-sm text-[#25293b]">PlanillaFácil Perú</strong><span>Versión educativa en desarrollo · No apta para pagos laborales reales</span></footer>
      </div>
    </main>
  );
}
