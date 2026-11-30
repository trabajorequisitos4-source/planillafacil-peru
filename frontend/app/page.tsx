import Link from "next/link";

const empleados = [
  { nombre: "Ana Torres", puesto: "Administración", iniciales: "AT", fondo: "bg-rose-100 text-rose-700" },
  { nombre: "Luis Medina", puesto: "Operaciones", iniciales: "LM", fondo: "bg-amber-100 text-amber-700" },
  { nombre: "Rosa Salazar", puesto: "Recursos humanos", iniciales: "RS", fondo: "bg-violet-100 text-violet-700" },
];

const funciones = [
  {
    numero: "01",
    titulo: "Organiza a tu personal",
    texto: "Registra trabajadores ficticios y revisa su información en un solo lugar.",
  },
  {
    numero: "02",
    titulo: "Lleva el control de asistencias",
    texto: "Explora cómo registrar incidencias, horarios y revisiones en la demostración.",
  },
  {
    numero: "03",
    titulo: "Entiende los conceptos de planilla",
    texto: "Consulta simulaciones educativas de ONP, AFP y otros conceptos, con explicaciones claras.",
  },
];

export default function Home() {
  return (
    <main className="min-h-screen overflow-hidden bg-[#c9f5fb] text-[#20243c]">
      <div className="mx-auto max-w-7xl px-5 pb-20 pt-7 sm:px-8 lg:px-12">
        <div className="mb-4 flex items-center justify-between px-2 text-[11px] font-medium text-[#47566a] sm:px-4">
          <span>Hecho para aprender y organizar mejor</span>
          <span className="hidden sm:inline">PlanillaFácil Perú · Demostración</span>
        </div>

        <header className="relative z-10 flex items-center justify-between gap-4 rounded-full bg-white/95 px-5 py-3 shadow-[0_10px_35px_rgba(25,54,78,0.08)] sm:px-7">
          <Link href="/" className="flex items-center gap-2.5 text-sm font-extrabold tracking-tight sm:text-base" aria-label="PlanillaFácil Perú, inicio">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#222640] text-lg text-white" aria-hidden="true">P</span>
            PlanillaFácil<span className="hidden text-[#38b1bd] sm:inline"> Perú</span>
          </Link>
          <nav className="hidden items-center gap-7 text-xs font-semibold text-[#52586b] md:flex" aria-label="Navegación principal">
            <a href="#beneficios" className="transition hover:text-[#168e9f]">Beneficios</a>
            <a href="#funciones" className="transition hover:text-[#168e9f]">Funciones</a>
            <a href="#como-funciona" className="transition hover:text-[#168e9f]">Cómo funciona</a>
            <a href="#preguntas" className="transition hover:text-[#168e9f]">Preguntas</a>
          </nav>
          <Link href="/login" className="shrink-0 rounded-full border border-[#222640] px-4 py-2.5 text-xs font-bold transition hover:bg-[#222640] hover:text-white sm:px-5">
            Iniciar sesión
          </Link>
        </header>

        <section className="relative grid items-start gap-10 pb-0 pt-20 sm:pt-24 lg:grid-cols-[minmax(0,1.3fr)_minmax(290px,.7fr)] lg:gap-14 lg:pt-28" aria-labelledby="titulo-principal">
          <div>
            <p className="mb-6 inline-flex rounded-full border border-[#7bcfd7] bg-white/55 px-4 py-2 text-xs font-bold tracking-wide text-[#286976]">
              PLATAFORMA DE DEMOSTRACIÓN PARA PERÚ
            </p>
            <h1 id="titulo-principal" className="max-w-3xl text-[clamp(3rem,6.3vw,6rem)] font-medium leading-[1.08] tracking-[-0.065em]">
              Tu personal y tus <span className="rounded-[0.35em] bg-[#f8f7db] px-2">planillas</span> más
              <span className="rounded-[0.35em] bg-[#f9ddec] px-2"> fáciles</span> de entender.
            </h1>
          </div>
          <div className="max-w-sm pt-2 lg:pt-20">
            <p className="text-lg leading-relaxed text-[#526177]">
              Explora una forma sencilla de organizar trabajadores, revisar asistencias y comprender cálculos de planillas peruanas.
            </p>
            <Link href="/login" className="mt-7 inline-flex items-center justify-center gap-3 rounded-full bg-[#222640] px-7 py-4 text-sm font-bold text-white shadow-[0_12px_26px_rgba(34,38,64,.17)] transition hover:bg-[#3b4262]">
              Entrar a mi demostración <span aria-hidden="true">↗</span>
            </Link>
            <p className="mt-3 text-xs text-[#647386]">Con tu cuenta existente · Sin pagos reales</p>
          </div>
        </section>

        <section className="relative mx-auto mt-16 max-w-6xl pt-4 sm:mt-20" aria-label="Vista ilustrativa del panel de PlanillaFácil">
          <div className="absolute -left-20 top-16 h-64 w-64 rounded-full bg-white/35 blur-3xl" aria-hidden="true" />
          <div className="absolute -right-16 bottom-0 h-64 w-64 rounded-full bg-[#a7dbe4]/50 blur-3xl" aria-hidden="true" />
          <div className="relative mr-5 rounded-[26px] border-[9px] border-[#232642] bg-white shadow-[0_35px_90px_rgba(33,53,79,.17)] sm:mr-24 sm:rounded-[34px] sm:border-[12px] lg:mr-32">
            <div className="rounded-[16px] bg-[#fbfcff] p-4 sm:rounded-[22px] sm:p-8 lg:p-10">
              <div className="mb-7 flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="mb-2 text-[10px] font-extrabold tracking-[0.2em] text-[#51a9b3]">PANEL DE EJEMPLO</p>
                  <h2 className="text-xl font-bold sm:text-2xl">Mi equipo de trabajo</h2>
                  <p className="mt-1 text-xs text-slate-500">Una vista sencilla para empezar</p>
                </div>
                <span className="rounded-full bg-[#e5f7ef] px-3 py-2 text-[10px] font-bold text-[#25846c]">● Datos ficticios</span>
              </div>
              <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
                <div className="rounded-2xl bg-[#eef7fd] p-4"><p className="text-[11px] text-[#6e7d90]">Trabajadores</p><p className="mt-2 text-2xl font-bold">03</p></div>
                <div className="rounded-2xl bg-[#f4effc] p-4"><p className="text-[11px] text-[#6e7d90]">Asistencias</p><p className="mt-2 text-2xl font-bold">En revisión</p></div>
                <div className="col-span-2 rounded-2xl bg-[#eff8ef] p-4 sm:col-span-1"><p className="text-[11px] text-[#6e7d90]">Modalidad</p><p className="mt-2 text-xl font-bold">Práctica</p></div>
              </div>
              <div className="overflow-hidden rounded-2xl border border-[#edf0f5] bg-white">
                <div className="grid grid-cols-[1.4fr_1fr_auto] gap-2 border-b border-[#edf0f5] bg-[#fafbfe] px-4 py-3 text-[10px] font-semibold text-[#8790a0] sm:px-6">
                  <span>Trabajador</span><span>Cargo</span><span>Estado</span>
                </div>
                {empleados.map((persona) => (
                  <div key={persona.nombre} className="grid grid-cols-[1.4fr_1fr_auto] items-center gap-2 border-b border-[#edf0f5] px-4 py-3 last:border-0 sm:px-6 sm:py-4">
                    <div className="flex min-w-0 items-center gap-2 sm:gap-3">
                      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[10px] font-bold sm:h-10 sm:w-10 ${persona.fondo}`}>{persona.iniciales}</span>
                      <span className="truncate text-[11px] font-bold sm:text-sm">{persona.nombre}</span>
                    </div>
                    <span className="truncate text-[10px] text-[#7a8494] sm:text-xs">{persona.puesto}</span>
                    <span className="rounded-full bg-[#eaf9f3] px-2 py-1 text-[9px] font-bold text-[#268268] sm:text-[10px]">Activo</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="absolute -bottom-9 right-0 hidden w-[210px] rounded-[30px] border-[8px] border-[#232642] bg-white p-3 shadow-[0_30px_70px_rgba(33,53,79,.2)] sm:block lg:right-10 lg:w-[245px]" aria-label="Vista de ejemplo en celular">
            <div className="mx-auto mb-5 h-1.5 w-14 rounded-full bg-[#232642]" aria-hidden="true" />
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#d0eaf1] text-lg font-bold text-[#2d6376]">PF</div>
            <p className="mt-3 text-sm font-bold">Hola, bienvenido</p>
            <p className="mb-5 text-[10px] text-[#8994a4]">Tu espacio de trabajo</p>
            <div className="space-y-2">
              <div className="rounded-xl bg-[#eaf8fc] p-3 text-xs font-semibold">Mi personal</div>
              <div className="rounded-xl bg-[#f6f4fb] p-3 text-xs font-semibold">Asistencias</div>
              <div className="rounded-xl bg-[#f3f8f3] p-3 text-xs font-semibold">Cálculos de práctica</div>
            </div>
            <p className="mt-5 text-[9px] text-[#8994a4]">Vista ilustrativa · No son datos reales</p>
          </div>
        </section>
        <p className="mt-16 text-center text-xs text-[#547582] sm:mt-20">Diseño ilustrativo del sistema · La plataforma real se encuentra en desarrollo.</p>
      </div>

      <section id="beneficios" className="bg-white px-5 py-20 sm:px-8 lg:py-24">
        <div className="mx-auto max-w-6xl">
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-[#1696a8]">Menos complicaciones</p>
          <h2 className="max-w-2xl text-3xl font-semibold tracking-tight sm:text-5xl">Entiende cada paso, incluso si no sabes de contabilidad.</h2>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-[#657184]">PlanillaFácil está diseñada para explicar la información laboral con palabras claras, guías paso a paso y vistas fáciles de consultar.</p>
          <div id="funciones" className="mt-12 grid gap-4 md:grid-cols-3">
            {funciones.map((funcion) => (
              <article key={funcion.numero} className="rounded-[26px] border border-[#e9eff2] bg-[#f8fbfc] p-7">
                <span className="text-sm font-bold text-[#1e9aac]">{funcion.numero}</span>
                <h3 className="mt-8 text-xl font-bold">{funcion.titulo}</h3>
                <p className="mt-3 text-sm leading-7 text-[#667386]">{funcion.texto}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="como-funciona" className="bg-[#f6f8fc] px-5 py-20 sm:px-8">
        <div className="mx-auto grid max-w-6xl items-center gap-8 lg:grid-cols-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#1696a8]">Empieza sin complicaciones</p>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight sm:text-5xl">Tres pasos para explorar PlanillaFácil.</h2>
          </div>
          <ol className="space-y-4">
            <li className="rounded-2xl bg-white p-5"><strong>1. Inicia sesión.</strong><p className="mt-1 text-sm text-[#667386]">Usa una cuenta de demostración autorizada.</p></li>
            <li className="rounded-2xl bg-white p-5"><strong>2. Revisa a tu personal.</strong><p className="mt-1 text-sm text-[#667386]">Registra y organiza trabajadores ficticios.</p></li>
            <li className="rounded-2xl bg-white p-5"><strong>3. Explora tus cálculos.</strong><p className="mt-1 text-sm text-[#667386]">Consulta simulaciones y sus explicaciones.</p></li>
          </ol>
        </div>
      </section>

      <section id="preguntas" className="bg-white px-5 py-20 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Preguntas frecuentes</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-[#e8eef1] p-6"><h3 className="font-bold">¿Puedo pagar planillas reales con esta versión?</h3><p className="mt-3 text-sm leading-6 text-[#657184]">No. Es una demostración educativa. Los cálculos todavía están en revisión y no deben usarse para pagos o declaraciones oficiales.</p></div>
            <div className="rounded-2xl border border-[#e8eef1] p-6"><h3 className="font-bold">¿Necesito saber contabilidad para empezar?</h3><p className="mt-3 text-sm leading-6 text-[#657184]">No. La guía está pensada para explicar conceptos de forma sencilla con información ficticia.</p></div>
          </div>
          <Link href="/login" className="mt-9 inline-flex rounded-full bg-[#222640] px-7 py-4 text-sm font-bold text-white transition hover:bg-[#3b4262]">Ir a iniciar sesión ↗</Link>
        </div>
      </section>
      <footer className="border-t border-[#dce8ed] bg-white px-5 py-8 text-sm text-[#647386] sm:px-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4">
          <span className="font-bold text-[#222640]">PlanillaFácil Perú</span>
          <span>Versión educativa en desarrollo · No apta para pagos laborales reales</span>
        </div>
      </footer>
    </main>
  );
}
