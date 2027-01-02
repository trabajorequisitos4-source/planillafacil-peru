import Link from "next/link";
import { NEGOCIO } from "../lib/negocio";

export default function PieDePagina() {
  return (
    <footer className="border-t border-line bg-surface px-4 py-6 text-sm text-muted print:hidden">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 pr-14">
        <p><strong className="text-ink">{NEGOCIO.nombre}</strong> · Demostración académica · No apta para pagos laborales reales</p>
        <nav aria-label="Información legal" className="flex flex-wrap gap-x-5 gap-y-2">
          <Link href="/privacidad" className="underline hover:text-brand">Privacidad</Link>
          <Link href="/terminos" className="underline hover:text-brand">Términos</Link>
          <Link href="/cookies" className="underline hover:text-brand">Cookies</Link>
          <Link href="/ayuda" className="underline hover:text-brand">Ayuda</Link>
        </nav>
      </div>
    </footer>
  );
}
