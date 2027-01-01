import type { Metadata } from "next";
import { Suspense } from "react";
import { Familjen_Grotesk, Figtree, Geist_Mono } from "next/font/google";
import "./globals.css";
import AppNavigation from "../components/app-navigation";
import ThemeToggle from "../components/theme-toggle";

const display = Familjen_Grotesk({
  variable: "--font-title",
  subsets: ["latin"],
});

const appSans = Figtree({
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
    <html lang="es" suppressHydrationWarning className={`${appSans.variable} ${display.variable} ${geistMono.variable} h-full antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: temaInicial }} />
      </head>
      <body className="min-h-full flex flex-col">
        {/* La navegación lee la ruta actual; en rutas dinámicas debe ir dentro de Suspense. */}
        <Suspense fallback={null}><AppNavigation /></Suspense>
        {children}
        <ThemeToggle />
      </body>
    </html>
  );
}
