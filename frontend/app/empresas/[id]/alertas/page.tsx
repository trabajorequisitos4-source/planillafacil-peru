import { Suspense } from "react";
import { connection } from "next/server";
import { OBLIGACIONES, diasHabiles, hoyLima } from "../../../../lib/alertas";
import { pilotoHabilitado } from "../../../../lib/mype/publicacion";
import { cerrarAlerta, guardarAlerta } from "../../alertas-actions";
import { Encabezado, botonPrimario, botonSecundario, campo, etiqueta } from "../../ui";
import { AvisosPlanilla, PlanillaNoPublicada, SinAcceso, contextoEmpresa } from "../../ui-planillas";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ ver?: string; estado?: string; error?: string }> };

const Canal = ({ valor }: { valor?: string }) => (
  <label className={etiqueta}>Canal<select name="canal" defaultValue={valor ?? "EMAIL"} className={campo}><option value="EMAIL">Correo</option><option value="WHATSAPP">WhatsApp</option></select></label>
);
const Dias = ({ valor }: { valor?: number }) => (
  <label className={etiqueta}>Avisar (días hábiles antes)<input name="dias" type="number" min={0} max={30} defaultValue={valor ?? 5} required className={campo} /></label>
);

// HU059 a HU062.
async function Contenido({ params, searchParams }: Props) {
  await connection();
  const [{ id }, { ver = "PENDIENTE", estado, error }] = await Promise.all([params, searchParams]);
  if (!pilotoHabilitado()) return <PlanillaNoPublicada />;
  const { supabase, empresa, rol } = await contextoEmpresa(id);
  if (!["DUENO", "RRHH", "CONTADOR"].includes(rol)) return <SinAcceso />;
  const { data, error: fallo } = await supabase.from("alertas").select("id_alerta,tipo_evento,descripcion,fecha_limite,canal,dias_aviso,estado")
    .eq("id_empresa", id).eq("estado", ver === "CUMPLIDA" ? "CUMPLIDA" : "PENDIENTE").order("fecha_limite");
  if (fallo) throw new Error("No se pudieron consultar las alertas.");
  const hoy = hoyLima();
  const gestiona = rol === "DUENO" || rol === "CONTADOR";

  return (
    <main className="min-h-screen px-4 py-8">
      <div className="mx-auto max-w-3xl space-y-5">
        <Encabezado grupo={empresa.razon_social} titulo="Alertas" texto="Vencimientos de pagos y declaraciones. Confirma cada fecha en el cronograma de SUNAT y de tu AFP." />
        <AvisosPlanilla estado={estado} error={error} />
        {gestiona && (
          <form action={guardarAlerta} className="grid gap-3 rounded-2xl border border-line bg-surface p-5 sm:grid-cols-2">
            <input type="hidden" name="empresa" value={id} />
            <label className={etiqueta}>Obligación<select name="tipo" className={campo}>{Object.entries(OBLIGACIONES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
            <label className={etiqueta}>Vence el<input name="fecha" type="date" required className={campo} /></label>
            <label className={etiqueta}>Detalle (obligatorio si es «otra»)<input name="descripcion" maxLength={120} className={campo} /></label>
            <Canal /><Dias />
            <div className="self-end"><button className={botonPrimario}>Crear alerta</button></div>
          </form>
        )}
        <form role="search" className="flex flex-wrap items-end gap-3">
          <label className={etiqueta}>Mostrar<select name="ver" defaultValue={ver} className={campo}><option value="PENDIENTE">Pendientes</option><option value="CUMPLIDA">Cumplidas</option></select></label>
          <button className={botonSecundario}>Buscar</button>
        </form>
        {(data ?? []).length === 0 && <p className="rounded-2xl border border-line bg-surface p-5 text-sm">No hay alertas para mostrar.</p>}
        {(data ?? []).map(a => {
          const faltan = diasHabiles(hoy, a.fecha_limite);
          const vencida = a.fecha_limite < hoy;
          const avisar = a.estado === "PENDIENTE" && (vencida || faltan <= a.dias_aviso);
          const titulo = `${OBLIGACIONES[a.tipo_evento]}${a.descripcion ? `: ${a.descripcion}` : ""}`;
          const mensaje = `${titulo} vence el ${a.fecha_limite} (${empresa.razon_social}).`;
          const enlace = a.canal === "WHATSAPP" ? `https://wa.me/?text=${encodeURIComponent(mensaje)}` : `mailto:?subject=${encodeURIComponent(titulo)}&body=${encodeURIComponent(mensaje)}`;
          return (
            <article key={a.id_alerta} className={`space-y-3 rounded-2xl border bg-surface p-4 text-sm ${avisar ? "border-amber-300" : "border-line"}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div><p className="text-base font-bold">{titulo}</p><p className="text-muted">Vence el {a.fecha_limite}</p></div>
                <p className={`font-bold ${avisar ? "text-amber-800" : "text-muted"}`}>{a.estado === "CUMPLIDA" ? "Cumplida" : vencida ? "Vencida" : faltan === 0 ? "Vence hoy" : `Faltan ${faltan} días hábiles`}</p>
              </div>
              {avisar && <a href={enlace} target="_blank" rel="noreferrer" className="font-bold text-brand underline">Enviar recordatorio</a>}
              {gestiona && (
                <div className="flex flex-wrap items-center gap-4">
                  {a.estado === "PENDIENTE" && (
                    <form action={cerrarAlerta}><input type="hidden" name="empresa" value={id} /><input type="hidden" name="alerta" value={a.id_alerta} />
                      <button name="nuevo" value="CUMPLIDA" className={botonSecundario}>Marcar cumplida</button></form>
                  )}
                  <form action={cerrarAlerta}><input type="hidden" name="empresa" value={id} /><input type="hidden" name="alerta" value={a.id_alerta} />
                    <button name="nuevo" value="ANULADA" className="font-semibold text-red-700 underline">Eliminar</button></form>
                </div>
              )}
              {gestiona && a.estado === "PENDIENTE" && (
                <details>
                  <summary className="cursor-pointer font-semibold text-brand">Cambiar canal o anticipación</summary>
                  <form action={guardarAlerta} className="mt-2 grid gap-3 sm:grid-cols-3">
                    <input type="hidden" name="empresa" value={id} /><input type="hidden" name="alerta" value={a.id_alerta} />
                    <Canal valor={a.canal} /><Dias valor={a.dias_aviso} />
                    <div className="self-end"><button className={botonSecundario}>Guardar</button></div>
                  </form>
                </details>
              )}
            </article>
          );
        })}
      </div>
    </main>
  );
}

export default function Page(props: Props) {
  return <Suspense fallback={<p className="p-8 text-sm">Cargando alertas…</p>}><Contenido {...props} /></Suspense>;
}
