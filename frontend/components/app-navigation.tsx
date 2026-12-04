"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Navegación consistente sin filtrar datos ni permisos: cada página comprueba Auth y RLS.
const items = [
  { href: "/dashboard", label: "Panel" },
  { href: "/empresas", label: "Empresas" },
  { href: "/demo/trabajadores", label: "Personal" },
  { href: "/demo/asistencias", label: "Asistencias" },
  { href: "/demo/preparar-planilla", label: "Preparar planilla" },
  { href: "/dashboard#pendientes", label: "Pendientes" },
  { href: "/mis-invitaciones", label: "Invitaciones" },
];

export default function AppNavigation() {
  const pathname = usePathname();
  if (!pathname || !(pathname.startsWith("/dashboard") || pathname.startsWith("/demo/") || pathname.startsWith("/admin/") || pathname === "/ayuda" || pathname === "/mis-invitaciones" || pathname.startsWith("/empresa/") || pathname === "/empresas" || pathname.startsWith("/empresas/"))) {
    return null;
  }
  return (
    <header className="sticky top-0 z-40 border-b border-[#e8eaf3] bg-white/95 text-[#20253b] shadow-sm backdrop-blur" aria-label="Navegación de PlanillaFácil">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3 sm:px-8">
        <Link href="/dashboard" className="flex items-center gap-2 text-sm font-extrabold tracking-tight sm:text-base">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#4a55db] text-lg italic text-white">P</span>
          PlanillaFácil<span className="text-[#4a55db]">.</span>
        </Link>
        <nav aria-label="Secciones principales" className="flex max-w-full flex-wrap items-center gap-x-5 gap-y-2 text-xs font-semibold sm:text-sm">
          {items.map(({ href,label }) => (
            <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined} className={`whitespace-nowrap hover:text-[#4a55db] ${pathname === href ? "text-[#4a55db]" : "text-[#687184]"}`}>
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
