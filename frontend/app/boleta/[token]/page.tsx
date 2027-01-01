import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { pilotoHabilitado } from "../../../lib/mype/publicacion";
import { PlanillaNoPublicada } from "../../empresas/ui-planillas";
import { Abrir } from "./abrir";

// El enlace es privado: no se indexa ni se envía como referencia a otros sitios.
export const metadata: Metadata = { title: "Mi boleta · PlanillaFácil", robots: { index: false, follow: false }, referrer: "no-referrer" };

async function Contenido({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const { token } = await params;
  if (!pilotoHabilitado()) return <PlanillaNoPublicada />;
  return (
    <main className="mx-auto max-w-xl space-y-4 px-4 py-10">
      <h1 className="text-2xl font-extrabold">Tu boleta de pago</h1>
      <Abrir token={token} />
    </main>
  );
}

export default function Page(props: { params: Promise<{ token: string }> }) {
  return <Suspense fallback={<p className="p-8 text-sm">Cargando…</p>}><Contenido {...props} /></Suspense>;
}
