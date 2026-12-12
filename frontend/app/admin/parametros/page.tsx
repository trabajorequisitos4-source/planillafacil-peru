import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "../../../lib/supabase/server";
import { aprobarTasa } from "./actions";

type Props = { searchParams: Promise<{ estado?: string }> };

type Pendiente = {
  id_version: string;
  codigo: string;
  alcance: string;
  valor: number | string;
  vigencia_desde: string;
  vigencia_hasta: string | null;
  fuente_url: string | null;
  fuente_documento: string | null;
};

function enlaceFuente(valor: string | null) {
  if (!valor) return null;
  try {
    const url = new URL(valor);
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

async function Contenido({ searchParams }: Props) {
  await connection();
  const { estado } = await searchParams;
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");

  const { data: esAdmin, error: adminError } =
    await supabase.rpc("es_aprobador_laboral");

  if (adminError) {
    throw new Error("No se pudo verificar el permiso de administración.");
  }

  if (esAdmin !== true) {
    return (
      <main className="min-h-screen bg-slate-100 p-8 text-slate-900">
        <div className="mx-auto max-w-3xl rounded-xl bg-white p-8 shadow">
          <h1 className="text-2xl font-bold">Administración laboral</h1>
          <p className="mt-4 text-slate-700">
            Acceso reservado a administradores laborales designados.
            Tu cuenta todavía no tiene autorización para aprobar tasas.
          </p>
          <Link href="/dashboard" className="mt-5 inline-block text-blue-700 underline">
            Volver al panel
          </Link>
        </div>
      </main>
    );
  }

  const { data, error } = await supabase.rpc("listar_tasas_laborales_pendientes");
  if (error) throw new Error("No se pudo consultar la lista de tasas pendientes.");
  const pendientes = (data ?? []) as Pendiente[];

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900">
      <div className="mx-auto max-w-5xl">
        <Link href="/dashboard" className="text-blue-700 underline">Volver al panel</Link>
        <Link href="/admin/parametros-legales" className="ml-5 text-blue-700 underline">Parámetros legales (RMV, UIT)</Link>
        <h1 className="mt-6 text-3xl font-bold">Revisión de tasas laborales</h1>
        <p className="mt-2 text-slate-600">
          Antes de aprobar, comprueba el documento oficial, el valor y su unidad,
          la administradora y las fechas. La aprobación es irreversible en esta fase.
        </p>
        {estado === "aprobada" && (
          <p role="status" className="mt-5 rounded-lg bg-green-50 p-4 text-green-800">
            La versión se aprobó y quedó registrada.
          </p>
        )}
        {(estado === "error" || estado === "id_invalido") && (
          <p role="alert" className="mt-5 rounded-lg bg-amber-50 p-4 text-amber-900">
            La aprobación falló. Comprueba permisos, fechas y versiones existentes.
          </p>
        )}
        {pendientes.length === 0 ? (
          <p className="mt-6 rounded-xl bg-white p-5">No hay tasas pendientes.</p>
        ) : (
          <div className="mt-6 grid gap-4">
            {pendientes.map((p) => {
              const fuente = enlaceFuente(p.fuente_url);
              return (
                <article key={p.id_version}
                  className="rounded-xl border bg-white p-5 shadow-sm">
                  <div className="flex flex-wrap justify-between gap-3">
                    <div>
                      <h2 className="font-bold">{p.codigo}</h2>
                      <p className="text-sm text-slate-600">
                        Alcance: {p.alcance}
                      </p>
                      <p className="mt-2 text-lg font-semibold">
                        Valor: {p.valor}
                        {(["AFP_TOPE_SEGURO","RMV_MYPE","UIT_MYPE","QUINTA_DEDUCCION"].includes(p.codigo)||p.codigo.startsWith("QUINTA_TOPE_")) ? " soles" : " %"}
                      </p>
                      <p className="mt-2 text-sm">
                        Desde: {p.vigencia_desde} · Hasta (exclusiva): {p.vigencia_hasta ?? "sin límite"}
                      </p>
                      <p className="mt-2 text-sm text-slate-600">
                        {p.fuente_documento ?? "Documento sin descripción"}
                      </p>
                      {fuente && (
                        <a href={fuente} target="_blank" rel="noopener noreferrer"
                          className="mt-2 inline-block text-sm text-blue-700 underline">
                          Consultar fuente oficial
                        </a>
                      )}
                    </div>
                    <form action={aprobarTasa}>
                      <input type="hidden" name="id_version" value={p.id_version}/>
                      <button type="submit"
                        className="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white hover:bg-blue-800">
                        Aprobar versión
                      </button>
                    </form>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}

export default function ParametrosPage(props: Props) {
  return (
    <Suspense fallback={<main className="p-8">Comprobando permisos...</main>}>
      <Contenido {...props} />
    </Suspense>
  );
}
