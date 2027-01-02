import type { Metadata } from "next";
import { Suspense } from "react";
import { Geist_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import AppNavigation from "../components/app-navigation";
import PieDePagina from "../components/pie-de-pagina";
import ThemeToggle from "../components/theme-toggle";

const appSans = Plus_Jakarta_Sans({
  variable: "--font-app",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "PlanillaFácil Perú | Gestión de personal",
  description: "Demo educativa de gestión de trabajadores, asistencia y simulaciones de planillas peruanas.",
};

// Aplica el tema guardado (o el del sistema) antes de pintar la página, para que no parpadee.
const temaInicial = `try{var t=localStorage.getItem("tema")||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" suppressHydrationWarning className={`${appSans.variable} ${geistMono.variable} h-full antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: temaInicial }} />
      </head>
      <body className="min-h-full flex flex-col">
        <a href="#contenido" className="salto">Saltar al contenido</a>
        {/* La navegación lee la ruta actual; en rutas dinámicas debe ir dentro de Suspense. */}
        <Suspense fallback={null}><AppNavigation /></Suspense>
        <div id="contenido" tabIndex={-1} className="flex flex-1 flex-col">{children}</div>
        <PieDePagina />
        <ThemeToggle />
      </body>
    </html>
  );
}
