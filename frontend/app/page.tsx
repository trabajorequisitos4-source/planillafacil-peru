import Link from "next/link";
import BoletaAnimada from "../components/boleta-animada";
import Calculadora from "../components/calculadora";
import ProximoVencimiento from "../components/proximo-vencimiento";

const perfiles = [
  ["Dueño o administrador", "Sigue cinco pasos. En cada uno te decimos qué hacer.", "/dashboard", "Abrir el panel"],
  ["Contador", "Prueba casos y mira de dónde sale cada cálculo.", "/laboratorio-contable", "Probar cálculos"],
  ["Trabajador", "Consulta tus boletas y tu saldo de vacaciones desde el celular.", "/mi-portal", "Ver el portal"],
];

const preguntas = [
  ["¿Puedo pagar sueldos desde aquí?", "No. Es un proyecto académico para practicar. No mueve dinero ni se conecta con bancos."],
  ["¿Las boletas son oficiales?", "No. Son ejemplos sin valor oficial. No las uses con tus trabajadores ni ante SUNAT."],
  ["¿Necesito saber de contabilidad?", "No. Usamos palabras simples y mostramos la cuenta en cada paso."],
  ["¿De dónde salen los cálculos?", "La calculadora usa valores de enero de 2027: sueldo mínimo de S/ 1,230 y las tasas de AFP publicadas por la SBS. Son referenciales y las normas pueden cambiar."],
  ["¿Se guarda lo que escribo?", "En la calculadora no. Lo que registras con tu cuenta sí se guarda; revisa la política de privacidad y usa solo datos ficticios."],
];

const boton = "rounded-xl px-6 py-3.5 text-sm font-bold transition";

export default function Home() {
  return (
    <main className="min-h-screen bg-canvas text-ink">
      <div aria-hidden="true" className="progreso" />
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-4">
          <Link href="/" className="flex items-center gap-2.5 text-lg font-extrabold">
            <span aria-hidden="true" className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-white">✓</span>
            PlanillaFácil <span className="font-medium text-muted">Perú</span>
          </Link>
          <nav aria-label="Menú principal" className="order-last flex w-full gap-6 overflow-x-auto text-sm font-semibold text-muted md:order-none md:w-auto">
            {[["/dashboard", "Panel"], ["/empresas", "Mi mes"], ["/empresas", "Beneficios"], ["/dashboard#pendientes", "Avisos"], ["/mi-portal", "Portal del trabajador"]].map(([href, texto]) => (
              <Link key={texto} href={href} className="whitespace-nowrap hover:text-brand">{texto}</Link>
            ))}
          </nav>
          <Link href="/login" className={`${boton} bg-brand text-white hover:bg-brand-strong`}>Ingresar</Link>
        </div>
      </header>

      <section aria-labelledby="portada-titulo" className="relative isolate overflow-hidden bg-[#4a55db] px-5 pb-28 pt-16 text-white">
        <div aria-hidden="true" className="flota pointer-events-none absolute -left-24 -top-10 -z-10 h-96 w-96 rounded-full bg-fuchsia-500/35 blur-3xl" />
        <div aria-hidden="true" className="flota pointer-events-none absolute -right-20 bottom-0 -z-10 h-96 w-96 rounded-full bg-sky-400/35 blur-3xl [animation-direction:alternate-reverse]" />
        <div aria-hidden="true" className="rejilla pointer-events-none absolute inset-0 -z-10" />
        <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2">
          <div>
            <h1 id="portada-titulo" className="entra max-w-xl text-[clamp(2.6rem,5vw,4.2rem)] font-extrabold leading-[1.08] tracking-[-0.045em]">Aprende a hacer tu planilla, paso a paso</h1>
            <p className="entra mt-6 max-w-md text-lg leading-8 [animation-delay:.12s]">Practica con una empresa de ejemplo antes de hacerlo en la tuya. Sin palabras difíciles y sin riesgo.</p>
            <div className="entra mt-8 flex flex-wrap gap-3 [animation-delay:.24s]">
              <Link href="/login" className={`${boton} brillo bg-white text-[#3c46c4] shadow-xl hover:scale-105`}>Empezar a practicar →</Link>
              <a href="#calculadora" className={`${boton} border border-white/60 hover:bg-white/10`}>Calcular un sueldo</a>
            </div>
            <p className="mt-6 max-w-md text-xs">Proyecto académico con datos ficticios. No paga sueldos ni emite boletas oficiales.</p>
          </div>
          <div className="sube"><BoletaAnimada /></div>
        </div>
        <div aria-hidden="true" className="zigzag" />
      </section>

      <div className="mx-auto max-w-6xl space-y-20 px-5 py-20">
        <section id="calculadora" aria-labelledby="calculadora-titulo" className="aparece scroll-mt-6">
          <h2 id="calculadora-titulo" className="text-3xl font-extrabold">¿Cuánto llega al bolsillo?</h2>
          <p className="mb-8 mt-2 text-muted">Escribe un sueldo y mira cada descuento.</p>
          <Calculadora />
        </section>

        <section aria-label="Vencimiento de la declaración" className="aparece grid gap-5 lg:grid-cols-[1.25fr_1fr]">
          <div className="relative flex min-h-72 items-end justify-center overflow-hidden rounded-3xl bg-brand-soft" role="img" aria-label="Ilustración de una panadería: panes en un estante y una computadora sobre el mostrador">
            <div aria-hidden="true" className="absolute inset-x-6 top-8 flex justify-around border-b-4 border-brand/40 text-6xl">
              {["🍞", "🥖", "🥐", "🍞"].map((p, i) => <span key={i} className="flota" style={{ animationDuration: `${5 + i}s` }}>{p}</span>)}
            </div>
            <span aria-hidden="true" className="burbuja left-8 top-36 text-sm font-bold text-[#252b7a]">¡Planilla lista!</span>
            <div aria-hidden="true" className="mb-6 text-center text-8xl">👩🏽‍🍳💻</div>
          </div>
          <ProximoVencimiento />
        </section>

        <section aria-labelledby="perfiles-titulo">
          <h2 id="perfiles-titulo" className="aparece text-3xl font-extrabold">Elige cómo practicar</h2>
          <ul className="mt-6 divide-y divide-line border-y border-line">
            {perfiles.map(([titulo, texto, href, accion]) => (
              <li key={titulo} className="aparece group grid items-center gap-3 py-5 transition-[padding] hover:pl-3 md:grid-cols-[1fr_2fr_auto]">
                <h3 className="text-lg font-bold group-hover:text-brand">{titulo}</h3>
                <p className="text-sm text-muted">{texto}</p>
                <Link href={href} className={`${boton} justify-self-start border border-line bg-surface group-hover:border-brand group-hover:bg-brand group-hover:text-white`}>{accion} →</Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="preguntas-titulo" className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
          <h2 id="preguntas-titulo" className="aparece text-3xl font-extrabold">Preguntas frecuentes</h2>
          <div className="divide-y divide-line border-b border-line">
            {preguntas.map(([pregunta, respuesta]) => (
              <details key={pregunta} className="group">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-bold hover:text-brand">
                  {pregunta}<span aria-hidden="true" className="text-xl transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="entra pb-4 text-sm leading-6 text-muted">{respuesta}</p>
              </details>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
