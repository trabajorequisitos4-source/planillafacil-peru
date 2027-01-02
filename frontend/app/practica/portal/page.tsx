import type { Metadata } from "next";
import AvisoEjemplo from "../../../components/aviso-ejemplo";

export const metadata: Metadata = { title: "Portal de práctica | PlanillaFácil Perú" };

const tarjeta = "rounded-2xl border border-line bg-surface";

export default function PortalPractica() {
  return (
    <main className="min-h-screen bg-canvas text-ink">
      <AvisoEjemplo />
      <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-8 sm:px-6 sm:py-12">
        <header className={`entra p-5 sm:p-8 ${tarjeta}`}>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Hola, Luis</h1>
          <p className="mt-2 text-lg text-muted">Tu boleta de enero 2027 todavía se está preparando. Datos ficticios de ejemplo.</p>
        </header>
        <div className="grid items-start gap-8 lg:grid-cols-2">
          <section aria-labelledby="boletas">
            <h2 id="boletas" className="mb-3 text-xl font-bold">Mis boletas</h2>
            <ul className={`divide-y divide-line ${tarjeta}`}>
              {["Diciembre 2026", "Noviembre 2026", "Octubre 2026"].map((mes, i) => (
                <li key={mes} className="entra" style={{ animationDelay: `${i * 0.08}s` }}>
                  <details className="group">
                    <summary className="flex cursor-pointer items-center justify-between gap-4 p-4 sm:px-6"><span className="flex-1 font-bold">{mes}</span><span className="font-semibold">S/ 1,070.10</span></summary>
                    <p className="border-t border-line p-4 text-sm text-muted sm:px-6">Boleta de práctica sin valor oficial. Neto recibido: S/ 1,070.10.</p>
                  </details>
                </li>
              ))}
            </ul>
          </section>
          <section aria-labelledby="vacaciones">
            <h2 id="vacaciones" className="mb-3 text-xl font-bold">Mis vacaciones</h2>
            <div className={`p-6 ${tarjeta}`}>
              <p><span className="salta block text-5xl font-extrabold text-brand">15</span>días libres</p>
              <p className="mt-2 text-sm text-muted">Ganaste 30. Usaste 15.</p>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
