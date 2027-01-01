import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { soles } from "../../../../lib/mensajes-sprint2";
import { pilotoHabilitado } from "../../../../lib/mype/publicacion";
import { calcularBeneficios, calcularLiquidacion } from "../../beneficios-actions";
import { Encabezado, botonPrimario, botonSecundario, campo, etiqueta } from "../../ui";
import { AvisosPlanilla, PlanillaNoPublicada, SinAcceso, contextoEmpresa } from "../../ui-planillas";
import { TIPOS, periodoDe } from "./tipos";

type Filtro = { tipo?: string; trabajador?: string; estado?: string; error?: string };
type Props = { params: Promise<{ id: string }>; searchParams: Promise<Filtro> };

// Periodos que ya empezaron, del más reciente al más antiguo.
function periodos(tipo: "GRATIFICACION" | "CTS") {
  const hoy = new Date();
  const lista: { valor: string; texto: string; desde: Date }[] = [];
  for (let anio = hoy.getFullYear() + 1; anio >= 2026; anio--) {
    for (const s of [2, 1]) {
      const desde = tipo === "GRATIFICACION" ? new Date(anio, s === 1 ? 0 : 6, 1) : s === 1 ? new Date(anio - 1, 10, 1) : new Date(anio, 4, 1);
      const mes = tipo === "GRATIFICACION" ? (s === 1 ? "Julio" : "Diciembre") : s === 1 ? "Depósito de mayo" : "Depósito de noviembre";
      if (desde <= hoy) lista.push({ valor: `${anio}-${s}`, texto: `${mes} ${anio}`, desde });
    }
  }
  return lista.sort((a, b) => +b.desde - +a.desde).slice(0, 4);
}

// HU035, HU039, HU047 Buscar · HU034, HU038, HU046 Calcular.
async function Contenido({ params, searchParams }: Props) {
  await connection();
  const [{ id }, { tipo, trabajador, estado, error }] = await Promise.all([params, searchParams]);
  if (!pilotoHabilitado()) return <PlanillaNoPublicada />;
  const { supabase, empresa, rol } = await contextoEmpresa(id);
  if (!["DUENO", "RRHH", "CONTADOR"].includes(rol)) return <SinAcceso />;
  const [personas, beneficios] = await Promise.all([
    supabase.from("trabajadores").select("id_trabajador,nombres,apellidos,estado").eq("id_empresa", id).order("apellidos"),
    supabase.from("beneficios").select("id_beneficio,id_trabajador,tipo,periodo_desde,periodo_hasta,monto,estado")
      .eq("id_empresa", id).neq("estado", "ANULADO").order("periodo_desde", { ascending: false }),
  ]);
  if (personas.error || beneficios.error) throw new Error("No se pudieron consultar los beneficios.");
  const nombre = new Map((personas.data ?? []).map(p => [p.id_trabajador, `${p.nombres} ${p.apellidos}`]));
  const cesados = (personas.data ?? []).filter(p => p.estado === "BAJA");
  const filas = (beneficios.data ?? []).filter(b => (!tipo || b.tipo === tipo) && (!trabajador || b.id_trabajador === trabajador));
  const calcula = rol === "DUENO" || rol === "CONTADOR";

  return (
    <main className="min-h-screen px-4 py-8">
      <div className="mx-auto max-w-3xl space-y-5">
        <Encabezado grupo={empresa.razon_social} titulo="Beneficios" texto="Gratificaciones, CTS y liquidaciones. El sistema aplica el régimen de cada trabajador." />
        <AvisosPlanilla estado={estado} error={error} />
        {calcula && (
          <section className="grid gap-3 sm:grid-cols-2" aria-label="Calcular">
            {(["GRATIFICACION", "CTS"] as const).map(t => (
              <form key={t} action={calcularBeneficios} className="space-y-3 rounded-2xl border border-line bg-surface p-5">
                <input type="hidden" name="empresa" value={id} />
                <input type="hidden" name="tipo" value={t} />
                <label className={etiqueta}>{TIPOS[t]}
                  <select name="periodo" className={campo}>{periodos(t).map(p => <option key={p.valor} value={p.valor}>{p.texto}</option>)}</select>
                </label>
                <button className={botonPrimario}>Calcular {TIPOS[t] === "CTS" ? "CTS" : "gratificación"}</button>
              </form>
            ))}
            {cesados.length > 0 && (
              <form action={calcularLiquidacion} className="flex flex-wrap items-end gap-3 rounded-2xl border border-line bg-surface p-5 sm:col-span-2">
                <input type="hidden" name="empresa" value={id} />
                <label className={etiqueta}>Liquidación de un trabajador cesado
                  <select name="trabajador" className={campo}>{cesados.map(p => <option key={p.id_trabajador} value={p.id_trabajador}>{nombre.get(p.id_trabajador)}</option>)}</select>
                </label>
                <button className={botonPrimario}>Calcular liquidación</button>
              </form>
            )}
          </section>
        )}
        <form role="search" className="flex flex-wrap items-end gap-3">
          <label className={etiqueta}>Tipo
            <select name="tipo" defaultValue={tipo ?? ""} className={campo}>
              <option value="">Todos</option>
              {Object.entries(TIPOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label className={etiqueta}>Trabajador
            <select name="trabajador" defaultValue={trabajador ?? ""} className={campo}>
              <option value="">Todos</option>
              {[...nombre].map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <button className={botonSecundario}>Buscar</button>
        </form>
        {filas.length === 0 && <p className="rounded-2xl border border-line bg-surface p-5 text-sm">No hay beneficios para mostrar. Calcula uno arriba.</p>}
        {filas.map(b => (
          <Link key={b.id_beneficio} href={`/empresas/${id}/beneficios/${b.id_beneficio}`}
            className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-surface p-4 text-sm hover:border-brand">
            <span><span className="block text-base font-bold">{nombre.get(b.id_trabajador)}</span>
              <span className="text-muted">{TIPOS[b.tipo]} · {periodoDe(b)} · {b.estado === "PAGADO" ? "Pagado" : "Por pagar"}</span></span>
            <span className="text-lg font-extrabold">{soles(b.monto)}</span>
          </Link>
        ))}
      </div>
    </main>
  );
}

export default function Page(props: Props) {
  return <Suspense fallback={<p className="p-8 text-sm">Cargando beneficios…</p>}><Contenido {...props} /></Suspense>;
}
