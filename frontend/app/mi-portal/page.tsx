import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { soles } from "../../lib/mensajes-sprint2";
import { nombreMes } from "../../lib/mensajes-sprint3";
import { pilotoHabilitado } from "../../lib/mype/publicacion";
import { createClient } from "../../lib/supabase/server";
import { actualizarContacto } from "../empresas/alertas-actions";
import { Encabezado, botonPrimario, campo, etiqueta } from "../empresas/ui";
import { AvisosPlanilla, PlanillaNoPublicada } from "../empresas/ui-planillas";

type Ficha = {
  id_trabajador: string; empresa: string; trabajador: string; celular: string; direccion: string;
  vacaciones: { ganados: number; gozados: number; saldo: number };
  cts: { desde: string; hasta: string; monto: number; estado: string; banco: string }[];
  boletas: { id: string; periodo: string; neto: number }[];
};

// HU066 a HU068 · Portal del trabajador.
async function Contenido({ searchParams }: { searchParams: Promise<{ estado?: string; error?: string }> }) {
  await connection();
  const { estado, error } = await searchParams;
  if (!pilotoHabilitado()) return <PlanillaNoPublicada />;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data, error: fallo } = await supabase.rpc("mi_portal");
  if (fallo) throw new Error("No se pudo cargar tu portal.");
  const fichas = (data ?? []) as Ficha[];

  return (
    <main className="min-h-screen px-4 py-8">
      <div className="mx-auto max-w-3xl space-y-5">
        <Encabezado grupo="Trabajador" titulo="Mi portal" texto="Tus boletas, vacaciones, CTS y datos de contacto." />
        <AvisosPlanilla estado={estado} error={error} />
        {fichas.length === 0 && <p className="rounded-2xl border border-line bg-surface p-5 text-sm">Tu empresa todavía no registró el correo <strong>{user.email}</strong> en tus datos de trabajador. Pídeselo al dueño o a RR. HH. Si el negocio es tuyo, <Link href="/dashboard" className="font-semibold text-brand underline">ve a tu panel</Link>.</p>}
        {fichas.map(f => (
          <section key={f.id_trabajador} className="space-y-4 rounded-2xl border border-line bg-surface p-5 text-sm">
            <header><h2 className="text-lg font-bold">{f.trabajador}</h2><p className="text-muted">{f.empresa}</p></header>
            <div><h3 className="font-bold">Boletas</h3>
              {f.boletas.length === 0 && <p className="text-muted">Sin boletas todavía.</p>}
              {f.boletas.map(b => <Link key={b.id} href={`/mi-portal/boleta/${b.id}`} className="flex justify-between border-t border-line py-2 hover:text-brand"><span>{nombreMes(b.periodo)}</span><strong>{soles(b.neto)}</strong></Link>)}
            </div>
            <div><h3 className="font-bold">Vacaciones</h3>
              <p>Saldo: <strong>{f.vacaciones.saldo} días</strong> (ganados {f.vacaciones.ganados}, programados o gozados {f.vacaciones.gozados})</p>
            </div>
            <div><h3 className="font-bold">CTS</h3>
              {f.cts.length === 0 && <p className="text-muted">Sin depósitos registrados.</p>}
              {f.cts.map(c => <p key={c.desde} className="flex justify-between border-t border-line py-2"><span>{c.desde} a {c.hasta} · {c.estado === "PAGADO" ? "Depositado" : "Pendiente"}{c.banco && ` · ${c.banco}`}</span><strong>{soles(c.monto)}</strong></p>)}
            </div>
            <form action={actualizarContacto} className="grid gap-3 sm:grid-cols-2">
              <input type="hidden" name="trabajador" value={f.id_trabajador} />
              <label className={etiqueta}>Celular<input name="celular" defaultValue={f.celular} maxLength={9} inputMode="tel" className={campo} /></label>
              <label className={etiqueta}>Dirección<input name="direccion" defaultValue={f.direccion} maxLength={150} className={campo} /></label>
              <div><button className={botonPrimario}>Guardar mis datos</button></div>
            </form>
          </section>
        ))}
      </div>
    </main>
  );
}

export default function Page(props: { searchParams: Promise<{ estado?: string; error?: string }> }) {
  return <Suspense fallback={<p className="p-8 text-sm">Cargando tu portal…</p>}><Contenido {...props} /></Suspense>;
}
