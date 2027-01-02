import type { Metadata } from "next";
import AvisoEjemplo from "../../components/aviso-ejemplo";
import Link from "next/link";
import PasosMes from "../../components/pasos-mes";

export const metadata: Metadata = { title: "Práctica | PlanillaFácil Perú" };

const tareas = [
  ["/practica/planilla", "Anotar una falta u hora extra", "También bonos y adelantos"],
  ["/practica/planilla", "Agregar un trabajador", "O cambiar sus datos"],
  ["/practica/portal", "Ver una boleta", "La de cada persona"],
  ["/#calculadora", "Calcular un beneficio", "Gratificación, CTS o vacaciones"],
  ["/#calculadora", "Revisar mis fechas", "Lo que vence pronto"],
];
const tarjeta = "rounded-2xl border border-line bg-surface";

export default function PracticaPage() {
  return (
    <main className="min-h-screen bg-canvas text-ink">
      <AvisoEjemplo />
      <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-8 sm:px-6 sm:py-12">
        <header className="entra">
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">¿Qué deseas hacer hoy?</h1>
          <p className="mt-2 text-lg text-muted">Estás practicando con una panadería de ejemplo.</p>
        </header>
        <section aria-labelledby="siguiente" className={`sube overflow-hidden ${tarjeta}`}>
          <div className="zona-indigo flex flex-col gap-5 bg-portada p-5 text-white sm:flex-row sm:items-center sm:justify-between sm:p-7">
            <div>
              <p className="font-medium text-portada-suave">Siguiente paso: 2 de 5</p>
              <h2 id="siguiente" className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">Anota las novedades del mes</h2>
            </div>
            <Link href="/practica/planilla" className="brillo self-start rounded-xl bg-white px-7 py-3.5 font-semibold text-[#3f46b8] transition hover:scale-105 sm:self-auto">Continuar →</Link>
          </div>
          <div className="px-1 py-5 sm:p-7"><PasosMes actual="novedades" listos={["trabajadores"]} destino="/practica/planilla" /></div>
        </section>
        <div className="grid items-start gap-8 lg:grid-cols-[1.5fr_1fr]">
          <section aria-labelledby="tareas">
            <h2 id="tareas" className="mb-3 text-xl font-bold">También puedes</h2>
            <ul className={`divide-y divide-line overflow-hidden ${tarjeta}`}>
              {tareas.map(([href, titulo, detalle], i) => (
                <li key={titulo} className="entra" style={{ animationDelay: `${i * 0.07}s` }}>
                  <Link href={href} className="group flex items-center justify-between gap-4 p-4 transition-colors hover:bg-brand-soft sm:px-6">
                    <span><span className="block font-bold">{titulo}</span><span className="text-sm text-muted">{detalle}</span></span>
                    <span aria-hidden="true" className="transition-transform group-hover:translate-x-2">→</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
          <div className="grid gap-8">
            <section aria-labelledby="avisos">
              <h2 id="avisos" className="mb-3 text-xl font-bold">Avisos</h2>
              <div className={`p-5 ${tarjeta}`}>
                <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-bold">Carmen pidió vacaciones</p><span className="rounded-full bg-alerta-fondo px-2.5 py-1 text-xs font-semibold text-alerta">Por responder</span></div>
                <p className="text-sm text-muted">Del 08/02/2027 al 14/02/2027. Son 7 días.</p>
              </div>
            </section>
            <section aria-labelledby="resumen">
              <h2 id="resumen" className="mb-3 text-xl font-bold">Resumen de enero 2027</h2>
              <div className={`p-5 sm:p-6 ${tarjeta}`}>
                <p className="text-muted">4 trabajadores reciben</p>
                <p className="salta text-4xl font-extrabold">S/ 7,682.38</p>
                <dl className="mt-3 divide-y divide-line border-t border-line">
                  {[["Descuentos", "S/ 1,189.93"], ["Costo para la empresa", "S/ 9,629.82"], ["Pasos listos", "1 de 5"]].map(([k, v]) => <div key={k} className="flex justify-between gap-3 py-2.5"><dt>{k}</dt><dd className="font-bold">{v}</dd></div>)}
                </dl>
                <p className="mt-3 text-sm text-muted">Ejemplo ficticio. Puede cambiar hasta que apruebes la planilla.</p>
              </div>
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}
