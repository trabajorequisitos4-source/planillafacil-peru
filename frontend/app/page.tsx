import Link from "next/link";
import BoletaEjemplo from "../components/boleta-ejemplo";

const PASOS = [
  ["Anota las novedades", "Horas extra, faltas, tardanzas y bonos del mes, cada una con su fecha y su trabajador."],
  ["Calcula y aprueba la planilla", "Cada monto se puede abrir para ver de dónde sale. Una persona prepara y otra aprueba."],
  ["Entrega las boletas", "En PDF, o con un enlace que el trabajador abre confirmando su documento."],
  ["Descarga los archivos", "Para PLAME, AFPnet y el banco. Revísalos antes de cargarlos en cada sistema."],
];

// Fechas límite de los beneficios que se pagan en meses fijos.
const MESES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Set", "Oct", "Nov", "Dic"];
const HITOS: Record<string, [string, string]> = { May: ["CTS", "15 de mayo"], Jul: ["Gratificación", "15 de julio"], Nov: ["CTS", "15 de noviembre"], Dic: ["Gratificación", "15 de diciembre"] };

const PREGUNTAS = [
  ["¿Puedo pagar sueldos reales desde aquí?", "Todavía no. Es un proyecto educativo: sus resultados no autorizan pagos ni declaraciones."],
  ["¿Necesito saber contabilidad?", "No. Los pasos siguen el orden del mes y cada cálculo se explica en palabras sencillas."],
  ["¿Qué puede ver el trabajador?", "Sus boletas, su saldo de vacaciones, sus depósitos de CTS y sus datos de contacto. Nada de otras personas."],
];

const ancho = "mx-auto max-w-[1180px] px-5 sm:px-8";

export default function Home() {
  return (
    <main className="min-h-screen bg-surface text-ink">
      <div className="bg-[#0b3d30] text-white">
        <header className={`${ancho} flex items-center justify-between gap-3 py-5`}>
          <Link href="/" className="font-display text-xl font-bold sm:text-2xl">PlanillaFácil<span className="text-[#ffd447]"> Perú</span></Link>
          <nav aria-label="Menú principal" className="flex items-center gap-5 text-sm font-semibold">
            <a href="#mes" className="hidden hover:text-[#ffd447] md:inline">Cómo funciona</a>
            <a href="#calendario" className="hidden hover:text-[#ffd447] md:inline">Calendario</a>
            <a href="#preguntas" className="hidden hover:text-[#ffd447] md:inline">Preguntas</a>
            <Link href="/login" className="rounded-full border border-white/40 px-5 py-2.5 hover:border-[#ffd447] hover:text-[#ffd447]">Ingresar</Link>
          </nav>
        </header>

        <section className={`${ancho} grid items-center gap-12 pb-20 pt-8 lg:grid-cols-[1.15fr_1fr] lg:pb-28 lg:pt-14`} aria-labelledby="portada">
          <div>
            <h1 id="portada" className="font-display text-[clamp(2.75rem,6.4vw,5.5rem)] font-bold leading-[1.02]">
              La planilla de tu negocio, <span className="text-[#ffd447]">sin enredos.</span>
            </h1>
            <p className="mt-6 max-w-[52ch] text-lg leading-8 text-[#d5e8e0]">Para micro y pequeñas empresas del Perú: registra a tu gente, calcula el mes y entrega a cada persona una boleta que sí se entiende.</p>
            <div className="mt-9 flex flex-wrap items-center gap-4">
              <Link href="/login" className="rounded-full bg-[#ffd447] px-7 py-4 font-bold text-[#10261f] transition hover:bg-white">Ingresar a mi cuenta</Link>
              <Link href="/laboratorio-contable" className="px-2 py-3 font-semibold underline decoration-[#ffd447] decoration-2 underline-offset-8 hover:text-[#ffd447]">Probar el laboratorio sin cuenta</Link>
            </div>
            <p className="mt-5 text-sm text-[#b9d3c8]">Versión educativa en desarrollo. No la uses para pagos laborales reales.</p>
          </div>
          <div className="flex justify-center lg:justify-end"><BoletaEjemplo /></div>
        </section>
      </div>

      <section id="mes" className={`${ancho} grid gap-10 py-24 lg:grid-cols-[0.8fr_1.2fr]`}>
        <div>
          <h2 className="font-display text-4xl font-bold leading-tight sm:text-5xl">Tu mes, en cuatro pasos.</h2>
          <p className="mt-4 max-w-[38ch] leading-7 text-muted">En el mismo orden en que ocurre, para que nada se quede para el último día.</p>
        </div>
        <ol className="border-t-2 border-ink">
          {PASOS.map(([titulo, texto], i) => (
            <li key={titulo} className="grid grid-cols-[3.5rem_1fr] gap-4 border-b border-line py-7">
              <span className="font-display text-4xl font-bold text-brand">{i + 1}</span>
              <div><h3 className="font-display text-2xl font-bold">{titulo}</h3><p className="mt-2 max-w-[60ch] leading-7 text-muted">{texto}</p></div>
            </li>
          ))}
        </ol>
      </section>

      <section id="calendario" className="bg-brand-soft py-24">
        <div className={ancho}>
          <h2 className="font-display text-4xl font-bold leading-tight sm:text-5xl">Cuatro fechas que no se olvidan.</h2>
          <p className="mt-4 max-w-[60ch] leading-7 text-muted">Las alertas avisan antes de cada vencimiento. Confirma siempre las condiciones que aplican a tu régimen.</p>
          <ol className="mt-12 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
            {MESES.map(mes => {
              const hito = HITOS[mes];
              return (
                <li key={mes} className={`min-h-28 rounded-xl p-3 ${hito ? "bg-[#0b3d30] text-white" : "hidden border border-line text-muted lg:block"}`}>
                  <p className="font-display text-lg font-bold">{mes}</p>
                  {hito && <><p className="mt-3 text-xs font-bold text-[#ffd447] [overflow-wrap:anywhere]">{hito[0]}</p><p className="text-xs">hasta el {hito[1]}</p></>}
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      <section id="preguntas" className={`${ancho} py-24`}>
        <h2 className="font-display text-4xl font-bold leading-tight sm:text-5xl">Preguntas frecuentes.</h2>
        <div className="mt-10 max-w-3xl border-t-2 border-ink">
          {PREGUNTAS.map(([p, r]) => (
            <details key={p} className="border-b border-line py-5">
              <summary className="cursor-pointer font-display text-xl font-bold">{p}</summary>
              <p className="mt-3 max-w-[65ch] leading-7 text-muted">{r}</p>
            </details>
          ))}
        </div>
      </section>

      <footer className="bg-[#0b3d30] text-white">
        <div className={`${ancho} flex flex-wrap items-center justify-between gap-4 py-10`}>
          <p className="font-display text-2xl font-bold">PlanillaFácil Perú</p>
          <p className="text-sm text-[#b9d3c8]">Proyecto educativo en desarrollo · No apto para pagos laborales reales</p>
        </div>
      </footer>
    </main>
  );
}
