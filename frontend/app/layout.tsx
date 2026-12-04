import type { Metadata } from "next";
import { Suspense } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import AppNavigation from "../components/app-navigation";

const geistSans = Geist({
  variable: "--font-geist-sans",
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

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {/* La navegación lee la ruta actual; en rutas dinámicas debe ir dentro de Suspense. */}
        <Suspense fallback={null}><AppNavigation /></Suspense>
        {children}
      </body>
    </html>
  );
}
