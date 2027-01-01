import Link from "next/link";
import Calculadora from "../components/calculadora";
import InteractiveDashboardPreview from "../components/interactive-dashboard-preview";
import ProximoVencimiento from "../components/proximo-vencimiento";

export default function Home() {
  return (
    <main className="min-h-screen bg-canvas px-3 py-4 text-ink sm:px-6 sm:py-8 lg:px-10">
      <div className="mx-auto max-w-[1400px] overflow-hidden rounded-[22px] border border-line bg-surface shadow-[0_25px_75px_rgba(25,36,61,0.07)]">
        <header className="flex min-h-[76px] items-center justify-between gap-3 border-b border-line px-5 sm:px-9 lg:px-16">
          <Link href="/" aria-label="PlanillaFácil Perú — Inicio" className="flex items-center gap-2.5 font-black tracking-[-0.04em]">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-xl italic text-white shadow-sm">P</span>
            <span className="text-lg sm:text-xl">PlanillaFácil<span className="text-brand">.</span></span>
          </Link>
          <nav aria-label="Menú principal" className="hidden items-center gap-8 text-[13px] font-medium text-ink lg:flex">
            <a href="#funciones" className="hover:text-brand">Plataforma</a>
            <a href="#ventajas" className="hover:text-brand">Beneficios</a>
            <a href="#demostracion" className="hover:text-brand">Demostración</a>
            <a href="#calculadora" className="hover:text-brand">Calculadora</a>
            <a href="#preguntas" className="hover:text-brand">Preguntas frecuentes</a>
          </nav>
          <div className="flex items-center gap-3 sm:gap-6">
            <Link href="/login" className="text-xs font-semibold text-brand hover:underline sm:text-sm">Ingresar</Link>
            <Link href="/login" className="rounded-[11px] bg-brand px-4 py-3 text-xs font-bold text-white shadow-sm transition hover:bg-brand-strong sm:px-6 sm:text-sm">Probar la demo</Link>
          </div>
        </header>

        <section className="relative isolate overflow-hidden px-5 pb-0 pt-20 text-center sm:px-9 sm:pt-28" aria-labelledby="portada-titulo">
          <div aria-hidden="true" className="flota pointer-events-none absolute left-[8%] top-16 -z-10 h-72 w-72 rounded-full bg-brand/20 blur-3xl" />
          <div aria-hidden="true" className="flota pointer-events-none absolute right-[10%] top-40 -z-10 h-80 w-80 rounded-full bg-sky-400/20 blur-3xl [animation-direction:alternate-reverse]" />
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-[10%] top-[85px] -z-10 h-[380px] opacity-40" style={{backgroundImage:"radial-gradient(#bec6f4 1.4px, transparent 1.4px)",backgroundSize:"13px 13px",maskImage:"radial-gradient(ellipse at center, black 12%, transparent 72%)"}}/>
          <p className="mx-auto mb-7 w-fit rounded-full border border-line bg-surface/90 px-3 py-1.5 text-xs font-semibold text-brand shadow-sm">
            <span className="mr-2 rounded-full bg-brand px-2 py-0.5 text-[10px] text-white">DEMO</span>
            Pensado para empresas en Perú
          </p>
          <h1 id="portada-titulo" className="mx-auto max-w-[950px] text-[clamp(2.7rem,5.8vw,5.6rem)] font-extrabold leading-[1.10] tracking-[-0.062em]">
            Tu planilla,{" "}<span className="sr-only">más sencilla.</span><span aria-hidden="true" className="palabras text-brand"><span>más sencilla.</span><span>más clara.</span><span>sin enredos.</span></span>
          </h1>
          <p className="mx-auto mt-6 max-w-[680px] text-base leading-7 text-muted sm:text-lg sm:leading-8">
            Organiza a tu personal, revisa asistencias y entiende los conceptos laborales de manera clara. Explora PlanillaFácil con datos ficticios y cálculos de demostración.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link href="/login" className="rounded-xl bg-brand px-7 py-4 text-sm font-bold text-white shadow-[0_10px_25px_rgba(74,85,219,.2)] transition hover:bg-brand-strong">Comenzar demostración</Link>
            <Link href="/laboratorio-contable" className="rounded-xl border border-line bg-surface px-7 py-4 text-sm font-semibold text-ink transition hover:border-brand">Laboratorio para contadores</Link>
          </div>
          <p className="mt-3 text-xs text-muted">Acceso con cuenta autorizada · Sin pagos laborales reales</p>

          <InteractiveDashboardPreview />
        </section>
        <section id="funciones" className="bg-surface px-6 pb-24 pt-24 sm:px-12 lg:px-20">
          <div className="mx-auto max-w-[1150px]"><p className="text-xs font-extrabold uppercase tracking-[.16em] text-brand">La plataforma</p><h2 className="mt-4 max-w-2xl text-3xl font-extrabold tracking-tight sm:text-5xl">Una experiencia más clara para tu equipo.</h2>
            <div id="ventajas" className="mt-12 grid gap-4 md:grid-cols-3">
              {[["Personal organizado","Trabajadores, condiciones e historial en un solo lugar."],["Planilla del mes","Novedades, cálculo explicado y aprobación."],["Boletas y archivos","PDF, enlace privado y archivos para PLAME, AFPnet y banco."],["Beneficios sociales","Gratificaciones, CTS, vacaciones y liquidaciones."],["Alertas y panel","Vencimientos a la vista y costo por trabajador."],["Portal del trabajador","Cada persona consulta sus boletas y su saldo de vacaciones."]].map(([title,desc])=><article key={title} className="aparece tarjeta-viva rounded-2xl border border-line bg-canvas p-7"><h3 className="text-xl font-bold">{title}</h3><p className="mt-3 text-sm leading-7 text-muted">{desc}</p></article>)}
            </div>
            <p className="mt-5 text-xs text-muted">Los módulos de planilla están en pruebas y todavía no se habilitan en esta versión pública.</p>
          </div>
        </section>
        <section id="calculadora" className="border-t border-line bg-canvas px-6 py-20 sm:px-12 lg:px-20">
          <div className="aparece mx-auto grid max-w-[1150px] items-center gap-10 lg:grid-cols-2">
            <div>
              <h2 className="text-3xl font-extrabold tracking-tight sm:text-5xl">Mueve el sueldo y mira a dónde va.</h2>
              <p className="mt-4 max-w-md leading-7 text-muted">Ejemplo de régimen general con ONP, sin otros conceptos. No es un cálculo oficial.</p>
              <ProximoVencimiento />
            </div>
            <Calculadora />
          </div>
        </section>
        <section id="preguntas" className="border-t border-line px-6 py-16 sm:px-12 lg:px-20"><div className="mx-auto max-w-[1150px]"><h2 className="text-3xl font-extrabold tracking-tight">Preguntas frecuentes</h2><div className="mt-8 grid gap-5 md:grid-cols-2"><div className="rounded-xl bg-canvas p-6"><h3 className="font-bold">¿Puedo pagar sueldos reales desde aquí?</h3><p className="mt-3 text-sm leading-6 text-muted">Todavía no. Esta versión sirve para demostraciones y aprendizaje; sus resultados no autorizan pagos ni declaraciones.</p></div><div className="rounded-xl bg-canvas p-6"><h3 className="font-bold">¿Necesito conocimientos contables?</h3><p className="mt-3 text-sm leading-6 text-muted">No. La experiencia está diseñada para acompañarte paso a paso con términos fáciles de entender.</p></div></div></div></section>
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-6 py-8 text-xs text-muted sm:px-12 lg:px-20"><strong className="text-sm text-ink">PlanillaFácil Perú</strong><span>Versión educativa en desarrollo · No apta para pagos laborales reales</span></footer>
      </div>
    </main>
  );
}
