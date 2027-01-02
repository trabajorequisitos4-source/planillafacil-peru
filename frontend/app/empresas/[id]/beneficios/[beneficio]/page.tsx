import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { UUID, fechaPe, soles } from "../../../../../lib/mensajes-sprint2";
import { pilotoHabilitado } from "../../../../../lib/mype/publicacion";
import { eliminarBeneficio, modificarBeneficio, pagarBeneficio } from "../../../beneficios-actions";
import { Encabezado, Migas, botonPrimario, botonSecundario, campo, etiqueta } from "../../../ui";
import { AvisosPlanilla, PlanillaNoPublicada, SinAcceso, contextoEmpresa } from "../../../ui-planillas";
import { TIPOS, periodoDe } from "../tipos";

type Props = { params: Promise<{ id: string; beneficio: string }>; searchParams: Promise<{ estado?: string; error?: string }> };

const CONCEPTOS: Record<string, string> = {
  basico: "Sueldo básico", asignacion_familiar: "Asignación familiar", promedio_variable: "Promedio de variables",
  sexto_gratificacion: "Sexto de gratificación", base: "Base de cálculo", sueldo_pendiente: "Sueldo pendiente",
  vacaciones: "Vacaciones", gratificacion: "Gratificación", bonificacion_extraordinaria: "Bonificación extraordinaria",
  cts: "CTS", descuento_pension: "Descuento de pensión",
};

// HU036–HU037, HU040–HU041, HU048–HU049.
async function Contenido({ params, searchParams }: Props) {
  await connection();
  const [{ id, beneficio }, { estado, error }] = await Promise.all([params, searchParams]);
  if (!pilotoHabilitado()) return <PlanillaNoPublicada />;
  if (!UUID.test(beneficio)) notFound();
  const { supabase, empresa, rol } = await contextoEmpresa(id);
  if (!["DUENO", "RRHH", "CONTADOR"].includes(rol)) return <SinAcceso />;
  const { data: b } = await supabase.from("beneficios").select("*").eq("id_empresa", id).eq("id_beneficio", beneficio).maybeSingle();
  if (!b) notFound();
  const { data: t } = await supabase.from("trabajadores").select("nombres,apellidos,numero_documento").eq("id_trabajador", b.id_trabajador).maybeSingle();
  const detalle = b.detalle as Record<string, unknown>;
  const editable = b.estado === "PENDIENTE" && (rol === "DUENO" || rol === "CONTADOR");
  const ocultos = <><input type="hidden" name="empresa" value={id} /><input type="hidden" name="beneficio" value={beneficio} /></>;

  return (
    <main className="min-h-screen px-4 py-8">
      <div className="mx-auto max-w-2xl space-y-5">
        <div className="print:hidden"><Migas items={[{ href: `/empresas/${id}/beneficios`, label: "← Beneficios" }]} /></div>
        <Encabezado grupo={empresa.razon_social} titulo={`${TIPOS[b.tipo]} de ${t?.nombres ?? ""} ${t?.apellidos ?? ""}`}
          texto={`${periodoDe(b)} · Documento ${t?.numero_documento ?? ""} · ${b.estado === "PAGADO" ? `Pagado el ${fechaPe(b.fecha_pago)}` : b.estado === "ANULADO" ? "Eliminado" : "Por pagar"}`} />
        <div className="print:hidden"><AvisosPlanilla estado={estado} error={error} /></div>
        <dl className="divide-y divide-line rounded-2xl border border-line bg-surface px-5 text-sm">
          {b.tipo !== "LIQUIDACION" && <div className="flex justify-between py-3"><dt>Días computables</dt><dd>{b.dias_computables} de 180</dd></div>}
          {Object.entries(CONCEPTOS).filter(([k]) => Number(detalle[k]) > 0).map(([k, nombre]) => (
            <div key={k} className="flex justify-between py-3"><dt className="text-muted">{nombre}{k === "vacaciones" ? ` (${detalle.dias_vacaciones} días)` : ""}</dt><dd>{soles(Number(detalle[k]))}</dd></div>
          ))}
          <div className="flex justify-between py-4 text-xl font-extrabold"><dt>Total</dt><dd>{soles(b.monto)}</dd></div>
        </dl>
        {b.banco && <p className="text-sm">Banco del depósito: <strong>{b.banco}</strong></p>}
        {b.observacion && <p className="text-sm">Observación: {b.observacion}</p>}
        {b.tipo === "LIQUIDACION" && <p className="text-sm text-muted">No incluye retención de renta de quinta: pide a tu contador que la revise. Para guardar en PDF usa Ctrl + P.</p>}

        {editable && (
          <div className="space-y-4 print:hidden">
            <form action={modificarBeneficio} className="space-y-3 rounded-2xl border border-line bg-surface p-5">
              {ocultos}
              <h2 className="font-bold">Corregir</h2>
              {b.tipo !== "LIQUIDACION" && <label className={etiqueta}>Días computables<input name="dias" type="number" min={1} max={180} defaultValue={b.dias_computables} className={campo} /></label>}
              {b.tipo === "CTS" && <label className={etiqueta}>Banco del depósito<input name="banco" maxLength={40} defaultValue={b.banco} className={campo} /></label>}
              <label className={etiqueta}>Observación<input name="observacion" maxLength={200} defaultValue={b.observacion} className={campo} /></label>
              <button className={botonSecundario}>Guardar cambios</button>
            </form>
            {rol === "DUENO" && (
              <form action={pagarBeneficio} className="flex flex-wrap items-end gap-3 rounded-2xl border border-line bg-surface p-5">
                {ocultos}
                <label className={etiqueta}>Fecha de pago<input type="date" name="fecha" required className={campo} /></label>
                <button className={botonPrimario}>Marcar como pagado</button>
              </form>
            )}
            <form action={eliminarBeneficio} className="flex flex-wrap items-center gap-3 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm">
              {ocultos}
              <label className="flex items-center gap-2"><input type="checkbox" name="confirmar" value="si" required /> Sí, quiero eliminarlo</label>
              <button className={botonSecundario}>Eliminar</button>
            </form>
          </div>
        )}
      </div>
    </main>
  );
}

export default function Page(props: Props) {
  return <Suspense fallback={<p className="p-8 text-sm">Cargando…</p>}><Contenido {...props} /></Suspense>;
}
