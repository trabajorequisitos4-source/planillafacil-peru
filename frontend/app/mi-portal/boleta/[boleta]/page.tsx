import { Suspense } from "react";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { UUID } from "../../../../lib/mensajes-sprint2";
import { pilotoHabilitado } from "../../../../lib/mype/publicacion";
import { createClient } from "../../../../lib/supabase/server";
import { BoletaVista } from "../../../empresas/[id]/boletas/boleta-vista";
import { Migas } from "../../../empresas/ui";
import { PlanillaNoPublicada } from "../../../empresas/ui-planillas";
import { Imprimir } from "./imprimir";

async function Contenido({ params }: { params: Promise<{ boleta: string }> }) {
  await connection();
  const { boleta } = await params;
  if (!pilotoHabilitado()) return <PlanillaNoPublicada />;
  if (!UUID.test(boleta)) notFound();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  // La base solo devuelve boletas propias y anota que se abrió.
  const { data } = await supabase.rpc("mi_boleta", { p_id: boleta });
  if (!data) notFound();
  return (
    <main className="mx-auto max-w-2xl space-y-4 px-4 py-8">
      <Migas items={[{ href: "/mi-portal", label: "← Mi portal" }]} />
      <BoletaVista c={data.contenido} huella={data.hash} />
      <Imprimir />
    </main>
  );
}

export default function Page(props: { params: Promise<{ boleta: string }> }) {
  return <Suspense fallback={<p className="p-8 text-sm">Cargando boleta…</p>}><Contenido {...props} /></Suspense>;
}
