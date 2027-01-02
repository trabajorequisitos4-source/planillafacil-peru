import type { Metadata } from "next";
import AvisoEjemplo from "../../../components/aviso-ejemplo";
import Link from "next/link";
import PasosMes from "../../../components/pasos-mes";

export const metadata: Metadata = { title: "Planilla de práctica | PlanillaFácil Perú" };

const equipo = [
  ["Rosa Quispe Huamán", "Maestra panadera", "2,016.96", "2,269.31", "252.35"],
  ["Luis Torres Rojas", "Ayudante de cocina", "1,034.43", "1,230.00", "195.57"],
  ["Carmen Flores Díaz", "Atención en tienda", "1,398.08", "1,573.00", "174.92"],
  ["Jorge Mamani Soto", "Administrador de tienda", "3,232.91", "3,800.00", "567.09"],
];
const tarjeta = "rounded-2xl border border-line bg-surface";

export default function PlanillaPractica() {
  return (
    <main className="min-h-screen bg-canvas text-ink">
      <AvisoEjemplo />
      <div className="border-b border-line bg-surface">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-4 px-4 py-5 sm:px-6 md:grid-cols-[auto_1fr] md:gap-10">
          <p className="text-lg font-bold">Enero 2027</p>
          <PasosMes actual="planillas" listos={["trabajadores"]} destino="/practica/planilla" />
        </div>
      </div>
      <div className="mx-auto grid w-full max-w-6xl gap-6 px-4 py-8 sm:px-6">
        <header className="entra">
          <h1 className="text-3xl font-extrabold tracking-tight">Revisa la planilla</h1>
          <p className="mt-2 text-muted">Esto recibe cada persona. Datos ficticios de ejemplo.</p>
        </header>
        <div className="grid items-start gap-6 lg:grid-cols-[1.5fr_1fr]">
          <ul className={`divide-y divide-line ${tarjeta}`}>
            {equipo.map(([nombre, cargo, neto, gana, descuento], i) => (
              <li key={nombre} className="entra flex flex-wrap items-center justify-between gap-3 p-5" style={{ animationDelay: `${i * 0.08}s` }}>
                <div><p className="font-bold">{nombre}</p><p className="text-sm text-muted">{cargo}</p><p className="mt-1 text-sm text-muted">Gana S/ {gana}. Se descuentan S/ {descuento}.</p></div>
                <p className="text-right text-2xl font-extrabold text-brand">S/ {neto}<span className="block text-xs font-semibold text-muted">recibe</span></p>
              </li>
            ))}
          </ul>
          <section aria-labelledby="total" className={`p-5 ${tarjeta}`}>
            <h2 id="total" className="text-xl font-bold">Total del mes</h2>
            <dl className="mt-3 divide-y divide-line">
              {[["Total que ganan", "S/ 8,872.31"], ["Descuentos", "− S/ 1,189.93"], ["Reciben", "S/ 7,682.38"], ["Costo para la empresa, con EsSalud", "S/ 9,629.82"]].map(([k, v]) => <div key={k} className="flex justify-between gap-3 py-3"><dt>{k}</dt><dd className="font-bold">{v}</dd></div>)}
            </dl>
            <Link href="/practica" className="mt-4 block rounded-xl bg-brand px-5 py-3.5 text-center font-semibold text-white hover:bg-brand-strong">Volver al panel</Link>
          </section>
        </div>
      </div>
    </main>
  );
}
