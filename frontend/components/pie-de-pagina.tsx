import Link from "next/link";
import Logo from "./logo";

const columnas = [
  { titulo: "Practica", enlaces: [["/dashboard", "Panel"], ["/empresas", "Mi empresa"], ["/mi-portal", "Portal del trabajador"], ["/ayuda", "Ayuda"]] },
  { titulo: "Información", enlaces: [["/privacidad", "Privacidad"], ["/terminos", "Términos"], ["/cookies", "Cookies"]] },
];

export default function PieDePagina() {
  return (
    <footer className="border-t border-line bg-surface px-4 py-10 text-sm text-muted print:hidden">
      <div className="mx-auto grid max-w-6xl gap-8 px-0 sm:px-2 md:grid-cols-[1.6fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-2 max-w-xs">Proyecto académico para practicar. No paga sueldos ni emite boletas oficiales. Los ejemplos de la portada son ficticios.</p>
        </div>
        {columnas.map(c => (
          <nav key={c.titulo} aria-label={c.titulo}>
            <p className="font-bold text-ink">{c.titulo}</p>
            <ul className="mt-2 space-y-2">
              {c.enlaces.map(([href, texto]) => <li key={href}><Link href={href} className="hover:text-brand hover:underline">{texto}</Link></li>)}
            </ul>
          </nav>
        ))}
      </div>
    </footer>
  );
}
