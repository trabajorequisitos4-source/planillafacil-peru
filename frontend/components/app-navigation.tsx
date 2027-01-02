"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { createClient } from "../lib/supabase/client";
import Logo from "./logo";
import PasosMes from "./pasos-mes";
import ThemeToggle from "./theme-toggle";

// Navegación sin filtrar datos ni permisos: cada página comprueba Auth y RLS.
export default function AppNavigation() {
  const pathname = usePathname() ?? "/";
  const [abiertoEn, setAbiertoEn] = useState<string | null>(null);
  const abierto = abiertoEn === pathname;
  const [conSesion, setConSesion] = useState(false);
  // Solo decide qué botón mostrar; el acceso lo comprueba el servidor en cada página.
  useEffect(() => {
    let activo = true;
    createClient().auth.getSession().then(({ data }) => { if (activo) setConSesion(!!data.session); }).catch(() => {});
    return () => { activo = false; };
  }, [pathname]);
  if (pathname.startsWith("/boleta/")) return null;
  const [, empresa, seccion] = pathname.match(/^\/empresas\/([0-9a-f-]{36})\/([a-z-]+)/i) ?? [];
  const principal = [
    ["/dashboard", "Panel"],
    [empresa ? `/empresas/${empresa}/planillas` : "/empresas", "Mi mes"],
    [empresa ? `/empresas/${empresa}/beneficios` : "/empresas", "Beneficios"],
    [empresa ? `/empresas/${empresa}/alertas` : "/dashboard#pendientes", "Avisos"],
    ["/mi-portal", "Portal del trabajador"],
  ];
  const extra = [["/demo/preparar-planilla", "Practicar"], ["/mis-invitaciones", "Invitaciones"], ["/ayuda", "Ayuda"], conSesion ? ["/cuenta/seguridad", "Mi cuenta"] : ["/login", "Ingresar"]];
  const enlace = "flex h-10 items-center rounded-lg px-3 text-sm font-semibold transition-colors hover:bg-brand-soft aria-[current=page]:text-tinta";

  return (
    <div className="print:hidden">
      <header className="sticky top-0 z-40 border-b border-line bg-canvas text-ink">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-2 px-4 sm:px-6">
          <Link href="/" aria-label="PlanillaFácil Perú, ir a la portada" className="mr-auto rounded-lg lg:mr-6"><Logo /></Link>
          <nav aria-label="Principal" className="mr-auto hidden gap-1 lg:flex">
            {principal.map(([href, texto]) => <Link key={texto} href={href} aria-current={pathname === href ? "page" : undefined} className={`${enlace} text-muted`}>{texto}</Link>)}
          </nav>
          <ThemeToggle />
          <Link href={conSesion ? "/dashboard" : "/login"} className="hidden h-11 items-center rounded-xl bg-brand px-5 text-sm font-semibold text-white transition hover:bg-brand-strong sm:inline-flex">{conSesion ? "Mi panel" : "Ingresar"}</Link>
          <button type="button" aria-expanded={abierto} aria-controls="menu-movil" aria-label="Abrir menú" onClick={() => setAbiertoEn(abierto ? null : pathname)} className="grid size-11 place-items-center rounded-xl border border-line bg-surface text-xl">☰</button>
        </div>
        {abierto && (
          <nav id="menu-movil" aria-label="Menú" className="entra border-t border-line bg-surface px-4 py-3" onKeyDown={e => { if (e.key === "Escape") setAbiertoEn(null); }}>
            <div className="mx-auto grid max-w-6xl gap-1 sm:grid-cols-3">
              {[...principal, ...extra].map(([href, texto]) => <Link key={texto} href={href} onClick={() => setAbiertoEn(null)} className={enlace}>{texto}</Link>)}
            </div>
          </nav>
        )}
      </header>
      {empresa && (
        <div className="border-b border-line bg-surface">
          <div className="mx-auto w-full max-w-6xl px-4 py-4 sm:px-6"><PasosMes empresa={empresa} actual={seccion} />
            <nav aria-label="Más de tu empresa" className="mt-3 flex flex-wrap justify-center gap-x-5 gap-y-1 text-sm font-semibold text-brand">
              {[["panel", "Resumen de costos"], ["vacaciones", "Vacaciones"], ["alertas", "Avisos"]].map(([ruta, texto]) => <Link key={ruta} href={`/empresas/${empresa}/${ruta}`} aria-current={seccion === ruta ? "page" : undefined} className="underline-offset-4 hover:underline aria-[current=page]:underline">{texto}</Link>)}
            </nav>
          </div>
        </div>
      )}
    </div>
  );
}
