import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { UUID } from "../../../../../lib/mensajes-sprint2";
import { nombreMes } from "../../../../../lib/mensajes-sprint3";
import { pilotoHabilitado } from "../../../../../lib/mype/publicacion";
import { anularBoleta, guardarDatosPago, rectificarBoleta } from "../../../boletas-actions";
import { Migas, botonPrimario, botonSecundario, campo, etiqueta } from "../../../ui";
import { AvisosPlanilla, PlanillaNoPublicada, SinAcceso, contextoEmpresa } from "../../../ui-planillas";
import { BoletaVista } from "../boleta-vista";
import { Compartir } from "./compartir";

type Props = { params: Promise<{ id: string; boleta: string }>; searchParams: Promise<{ estado?: string; error?: string }> };

async function Contenido({ params, searchParams }: Props) {
  await connection();
  const [{ id, boleta }, { estado, error }] = await Promise.all([params, searchParams]);
  if (!pilotoHabilitado()) return <PlanillaNoPublicada />;
  if (!UUID.test(boleta)) notFound();
  const { supabase, rol } = await contextoEmpresa(id);
  if (!["DUENO", "RRHH", "CONTADOR"].includes(rol)) return <SinAcceso />;
  const { data: b } = await supabase.from("boletas").select("id_trabajador,periodo,contenido,hash_sha256,estado,motivo,fecha_acuse")
    .eq("id_boleta", boleta).eq("id_empresa", id).maybeSingle();
  if (!b) notFound();
  const { data: pago } = await supabase.from("datos_pago_trabajador").select("banco,cuenta,cuspp,celular,correo").eq("id_trabajador", b.id_trabajador).maybeSingle();
  const vigente = b.estado !== "ANULADA";
  const gestiona = rol === "DUENO" || rol === "CONTADOR";
  const ocultos = <><input type="hidden" name="empresa" value={id} /><input type="hidden" name="boleta" value={boleta} /></>;

  return (
    <main className="min-h-screen px-4 py-8">
      <div className="mx-auto max-w-3xl space-y-5">
        <Migas items={[{ href: `/empresas/${id}/boletas`, label: "← Boletas" }]} />
        <h1 className="text-2xl font-extrabold">Boleta de {nombreMes(b.periodo)}</h1>
        <AvisosPlanilla estado={estado} error={error} />
        {!vigente && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">Anulada: {b.motivo}</p>}
        {b.fecha_acuse && <p className="text-sm">El trabajador la abrió el {new Date(b.fecha_acuse).toLocaleString("es-PE", { timeZone: "America/Lima" })}.</p>}
        <BoletaVista c={b.contenido} huella={b.hash_sha256} />
        <a href={`/empresas/${id}/boletas/${boleta}/pdf`} className={`inline-block ${botonSecundario}`}>Descargar PDF</a>
        {vigente && <Compartir empresa={id} boleta={boleta} celular={pago?.celular ?? ""} correo={pago?.correo ?? ""} periodo={nombreMes(b.periodo)} />}
        {(rol === "DUENO" || rol === "RRHH") && (
          <details className="rounded-2xl border border-line bg-surface p-5 text-sm">
            <summary className="cursor-pointer font-bold">Datos de pago y contacto del trabajador</summary>
            <form action={guardarDatosPago} className="mt-3 grid gap-3 sm:grid-cols-2">
              {ocultos}<input type="hidden" name="trabajador" value={b.id_trabajador} />
              <label className={etiqueta}>Banco<input name="banco" defaultValue={pago?.banco} maxLength={40} className={campo} /></label>
              <label className={etiqueta}>Número de cuenta<input name="cuenta" defaultValue={pago?.cuenta} maxLength={20} inputMode="numeric" className={campo} /></label>
              <label className={etiqueta}>CUSPP (solo AFP)<input name="cuspp" defaultValue={pago?.cuspp} maxLength={12} className={campo} /></label>
              <label className={etiqueta}>Celular<input name="celular" defaultValue={pago?.celular} maxLength={9} inputMode="tel" className={campo} /></label>
              <label className={etiqueta}>Correo<input name="correo" type="email" defaultValue={pago?.correo} maxLength={120} className={campo} /></label>
              <div className="self-end"><button className={botonPrimario}>Guardar</button></div>
            </form>
          </details>
        )}
        {vigente && gestiona && (<>
          <form action={rectificarBoleta} className="space-y-2 rounded-2xl border border-line bg-surface p-5 text-sm">
            {ocultos}
            <label className={etiqueta}>Rectificar: motivo<input name="motivo" required minLength={5} maxLength={200} className={campo} /></label>
            <p className="text-muted">Anula esta boleta y emite otra con los datos actuales. Los importes de una planilla aprobada no cambian.</p>
            <button className={botonSecundario}>Rectificar</button>
          </form>
          <form action={anularBoleta} className="space-y-2 rounded-2xl border border-red-200 bg-surface p-5 text-sm">
            {ocultos}
            <label className={etiqueta}>Anular: motivo<input name="motivo" required minLength={5} maxLength={200} className={campo} /></label>
            <label className="flex items-center gap-2"><input type="checkbox" name="confirmar" value="si" required />La boleta se emitió por error.</label>
            <button className="font-semibold text-red-700 underline">Anular boleta</button>
          </form>
        </>)}
      </div>
    </main>
  );
}

export default function Page(props: Props) {
  return <Suspense fallback={<p className="p-8 text-sm">Cargando boleta…</p>}><Contenido {...props} /></Suspense>;
}
