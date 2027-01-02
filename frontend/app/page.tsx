import Link from "next/link";
import Calculadora from "../components/calculadora";
import InteractiveDashboardPreview from "../components/interactive-dashboard-preview";
import PausaAnimaciones from "../components/pausa-animaciones";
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

        <div aria-hidden="true" className="progreso" />
        <section className="relative isolate overflow-hidden bg-[#4a55db] px-5 pb-40 pt-16 text-center text-white sm:px-9 sm:pt-24" aria-labelledby="portada-titulo">
          <div aria-hidden="true" className="flota pointer-events-none absolute -left-20 top-0 -z-10 h-96 w-96 rounded-full bg-fuchsia-500/40 blur-3xl" />
          <div aria-hidden="true" className="flota pointer-events-none absolute -right-16 bottom-0 -z-10 h-96 w-96 rounded-full bg-sky-400/40 blur-3xl [animation-direction:alternate-reverse]" />
          <div aria-hidden="true" className="rejilla pointer-events-none absolute inset-0 -z-10" />
          <div aria-hidden="true" className="pointer-events-none hidden text-left text-sm font-bold text-[#252b7a] xl:block">
            <span className="burbuja left-[4%] top-28">✓ Boleta lista</span>
            <span className="burbuja right-[5%] top-24 [animation-delay:-2s]">S/ 1,566.00</span>
            <span className="burbuja bottom-48 left-[7%] [animation-delay:-4s]">🌴 Vacaciones</span>
            <span className="burbuja bottom-56 right-[8%] [animation-delay:-1s]">📅 CTS en mayo</span>
          </div>
          <p className="entra mx-auto mb-7 w-fit rounded-full border border-white/40 bg-white/10 px-4 py-2 text-xs font-bold">Demostración · Pensado para empresas en Perú</p>
          <h1 id="portada-titulo" className="entra mx-auto max-w-[900px] text-[clamp(2.6rem,5.6vw,5.2rem)] font-extrabold leading-[1.1] tracking-[-0.055em] [animation-delay:.1s]">
            Aprende a hacer tu planilla,{" "}<span className="sr-only">paso a paso.</span><span aria-hidden="true" className="palabras"><span>paso a paso.</span><span>sin enredos.</span><span>sin riesgo.</span></span>
          </h1>
          <p className="entra mx-auto mt-6 max-w-[620px] text-base leading-7 text-white sm:text-lg sm:leading-8 [animation-delay:.2s]">Practica con una empresa de ejemplo antes de hacerlo en la tuya. Sin palabras difíciles.</p>
          <div className="entra mt-8 flex flex-wrap items-center justify-center gap-3 [animation-delay:.3s]">
            <Link href="/login" className="brillo rounded-xl bg-white px-7 py-4 text-sm font-extrabold text-[#3c46c4] shadow-xl transition hover:scale-105">Empezar a practicar →</Link>
            <a href="#calculadora" className="rounded-xl border border-white/60 px-7 py-4 text-sm font-bold transition hover:bg-white/10">Calcular un sueldo</a>
            <Link href="/laboratorio-contable" className="rounded-xl border border-white/60 px-7 py-4 text-sm font-bold transition hover:bg-white/10">Laboratorio para contadores</Link>
          </div>
          <p className="mt-4 text-xs text-white">Proyecto académico con datos ficticios. No paga sueldos ni emite boletas oficiales.</p>
          <div className="mt-6"><PausaAnimaciones /></div>
          <div aria-hidden="true" className="zigzag" />
        </section>

        <div className="relative z-10 -mt-32 px-5 sm:px-9">
          <div className="sube"><InteractiveDashboardPreview /></div>
        </div>

        <div aria-hidden="true" className="overflow-hidden border-y border-line bg-brand-soft py-4 text-lg font-extrabold text-brand">
          <div className="cinta">
            {[0, 1].map(i => <span key={i}>Gratificaciones ✦ CTS ✦ Vacaciones ✦ ONP ✦ AFP ✦ EsSalud ✦ Boletas ✦ Liquidaciones ✦&nbsp;</span>)}
          </div>
        </div>

        <section aria-labelledby="pasos-titulo" className="px-6 py-20 sm:px-12 lg:px-20">
          <div className="mx-auto max-w-[1150px]">
            <h2 id="pasos-titulo" className="aparece text-3xl font-extrabold tracking-tight sm:text-5xl">Tu mes en cinco pasos.</h2>
            <ol className="pasos mt-12 grid gap-6 sm:grid-cols-5">
              {["Trabajadores", "Novedades", "Planillas", "Boletas", "Archivos"].map((paso, i) => (
                <li key={paso} className="aparece relative flex items-center gap-4 sm:flex-col sm:text-center">
                  <span className="pulso flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-brand text-2xl font-extrabold text-white" style={{ animationDelay: `${i * 0.5}s` }}>{i + 1}</span>
                  <span className="font-bold">{paso}</span>
                </li>
              ))}
            </ol>
          </div>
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
      </div>
    </main>
  );
}
