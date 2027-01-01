"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Navegación consistente sin filtrar datos ni permisos: cada página comprueba Auth y RLS.
const items = [
  { href: "/dashboard", label: "Inicio" },
  { href: "/empresas", label: "Mi empresa" },
  { href: "/mi-portal", label: "Mi portal" },
  { href: "/demo/preparar-planilla", label: "Practicar" },
  { href: "/mis-invitaciones", label: "Invitaciones" },
  { href: "/ayuda", label: "Ayuda" },
];

// Dentro de una empresa: los pasos del mes, siempre a la vista.
const pasos = [
  { ruta: "panel", label: "Panel" },
  { ruta: "trabajadores", label: "Trabajadores" },
  { ruta: "novedades", label: "Novedades" },
  { ruta: "planillas", label: "Planillas" },
  { ruta: "boletas", label: "Boletas" },
  { ruta: "archivos", label: "Archivos" },
  { ruta: "beneficios", label: "Beneficios" },
  { ruta: "vacaciones", label: "Vacaciones" },
  { ruta: "alertas", label: "Alertas" },
];

const pestana = (activa: boolean) =>
  `whitespace-nowrap rounded-full px-4 py-2 text-sm font-bold transition ${activa ? "bg-brand text-white" : "text-muted hover:bg-brand-soft hover:text-ink"}`;

export default function AppNavigation() {
  const pathname = usePathname();
  if (!pathname || !(pathname.startsWith("/dashboard") || pathname.startsWith("/demo/") || pathname.startsWith("/admin/") || pathname === "/ayuda" || pathname === "/mis-invitaciones" || pathname.startsWith("/mi-portal") || pathname.startsWith("/empresa/") || pathname === "/empresas" || pathname.startsWith("/empresas/"))) {
    return null;
  }
  const empresa = pathname.match(/^\/empresas\/([0-9a-f-]{36})\//i)?.[1];
  const activa = (href: string) =>
    href === "/empresas" ? pathname.startsWith("/empresa") : href.startsWith("/demo") ? pathname.startsWith("/demo") : pathname === href;
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface text-ink" aria-label="Navegación de PlanillaFácil">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3">
        <Link href="/dashboard" className="flex items-center gap-2 text-base font-extrabold">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-lg text-white">P</span>
          PlanillaFácil
        </Link>
        <nav aria-label="Secciones principales" className="flex max-w-full gap-1 overflow-x-auto">
          {items.map(({ href, label }) => (
            <Link key={href} href={href} aria-current={activa(href) ? "page" : undefined} className={pestana(activa(href))}>{label}</Link>
          ))}
        </nav>
      </div>
      {empresa && (
        <nav aria-label="Pasos del mes" className="border-t border-line">
          <div className="mx-auto flex max-w-5xl gap-1 overflow-x-auto px-4 py-2">
            {pasos.map(p => {
              const href = `/empresas/${empresa}/${p.ruta}`;
              return <Link key={p.ruta} href={href} aria-current={pathname.startsWith(href) ? "page" : undefined} className={pestana(pathname.startsWith(href))}>{p.label}</Link>;
            })}
          </div>
        </nav>
      )}
    </header>
  );
}
