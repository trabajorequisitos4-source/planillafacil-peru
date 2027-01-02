import Link from "next/link";
import { ACTUALIZADO, NEGOCIO, PENDIENTE } from "../lib/negocio";

export default function PaginaLegal({ titulo, resumen, children }: { titulo: string; resumen: string; children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-canvas text-ink">
      <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-8 sm:px-6 sm:py-12 lg:grid-cols-[12rem_minmax(0,1fr)] lg:gap-16">
      <nav aria-label="Páginas legales" className="flex gap-1 self-start lg:flex-col">
        {[["/privacidad", "Privacidad"], ["/terminos", "Términos"], ["/cookies", "Cookies"]].map(([href, texto]) => (
          <Link key={href} href={href} aria-current={titulo.toLowerCase().includes(texto.toLowerCase()) ? "page" : undefined} className="flex min-h-11 items-center rounded-xl px-3 font-semibold text-muted hover:bg-brand-soft aria-[current=page]:bg-brand-soft aria-[current=page]:text-ink">{texto}</Link>
        ))}
      </nav>
      <article className="entra max-w-2xl [&_a]:font-semibold [&_a]:text-brand [&_a]:underline [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-bold [&_li]:mt-2 [&_p]:mt-3 [&_p]:leading-7 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-5">
        <h1 className="text-3xl font-extrabold">{titulo}</h1>
        <p className="text-sm text-muted">Última actualización: {ACTUALIZADO}</p>
        <p>{resumen}</p>
        {children}
      </article>
      </div>
    </main>
  );
}

export function DatosDelResponsable() {
  const filas = [
    ["Nombre del sitio", NEGOCIO.nombre],
    ["Naturaleza", NEGOCIO.naturaleza],
    ["Responsable", NEGOCIO.responsable],
    ["RUC", NEGOCIO.ruc],
    ["Domicilio", NEGOCIO.domicilio],
    ["Correo de contacto", NEGOCIO.correo],
  ];
  return (
    <dl className="mt-3 grid gap-2 rounded-xl bg-canvas p-4 text-sm sm:grid-cols-[12rem_1fr]">
      {filas.map(([k, v]) => (
        <div key={k} className="contents"><dt className="font-semibold">{k}</dt><dd>{v || PENDIENTE}</dd></div>
      ))}
    </dl>
  );
}
