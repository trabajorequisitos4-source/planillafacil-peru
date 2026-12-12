import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "../../../lib/supabase/server";
import { revisarIncidencia } from "./actions";
import { designarRevisor } from "./delegacion-actions";
import { responderInvitacion } from "./aceptacion-actions";

type Props = { searchParams: Promise<{ estado?: string; periodo?: string }> };
type Registro = {
  id_incidencia: string;
  id_demo: string;
  fecha: string;
  trabajador: string;
  tipo: string;
  minutos_tardanza: number | null;
  observacion: string;
  estado: string;
  comentario: string;
  revisado_en: string | null;
  puede_revisar: boolean;
  puede_delegar: boolean;
};

const decisiones: Record<string, string> = {
  PENDIENTE: "Pendiente",
  APROBADA: "Aprobada internamente",
  OBSERVADA: "Observada",
  RECHAZADA: "Rechazada",
};

const tipos: Record<string, string> = {
  ASISTENCIA: "Asistencia registrada",
  INASISTENCIA: "Inasistencia reportada",
  TARDANZA: "Tardanza",
  PERMISO: "Permiso",
  DESCANSO_MEDICO: "Descanso médico",
  VACACIONES: "Vacaciones",
};

async function Contenido({ searchParams }: Props) {
  await connection();
  const { periodo: periodoParam, estado } = await searchParams;
  const periodo = periodoParam && /^\d{4}-(0[1-9]|1[0-2])$/.test(periodoParam)
    ? periodoParam : "2026-11";
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");

  const { data: demoPropio, error: demoError } = await supabase
    .from("entornos_demo")
    .select("id_demo")
    .eq("id_usuario", user.id)
    .maybeSingle();
  if (demoError) throw new Error("No se pudo comprobar tu demostración.");

  // La invitación tiene dos etapas: el propietario invita y el revisor acepta.
  // Solo mostraremos contadores, sin exponer datos de otra cuenta.
  const { data: revisoresPropios, error: revisoresError } = demoPropio
    ? await supabase.from("demo_revisores_autorizados")
        .select("activo,aceptado_en")
        .eq("id_demo",demoPropio.id_demo)
        .eq("activo",true)
    : { data: [], error: null };
  if (revisoresError) throw new Error("No se pudo consultar el estado de las invitaciones.");
  const invitacionesPorAceptar = (revisoresPropios ?? []).filter(r => !r.aceptado_en).length;
  const revisoresAceptados = (revisoresPropios ?? []).filter(r => !!r.aceptado_en).length;

  const { data: invitaciones, error: invitacionesError } = await supabase
    .from("demo_revisores_autorizados")
    .select("id_demo,activo,aceptado_en")
    .eq("id_revisor",user.id)
    .eq("activo",true)
    .is("aceptado_en",null);
  if(invitacionesError)throw new Error("No se pudieron comprobar invitaciones.");

  const { data, error } = await supabase.rpc("listar_revision_incidencias_demo", {
    p_periodo: `${periodo}-01`,
  });
  const registros = (data ?? []) as Registro[];
  const ids = registros.map(r => r.id_incidencia);
  const { data: documentos, error: documentosError } = ids.length
    ? await supabase.from("demo_sustentos_incidencias")
        .select("id_sustento,id_incidencia,nombre_archivo")
        .in("id_incidencia",ids)
    : {data:[],error:null};
  if(documentosError){
    throw new Error("No se pudieron consultar los documentos autorizados.");
  }
  const archivosPorIncidencia = new Map<string,{
    id_sustento:string;
    nombre_archivo:string;
  }[]>();
  for(const doc of documentos ?? []){
    const lista=archivosPorIncidencia.get(doc.id_incidencia) ?? [];
    lista.push({id_sustento:doc.id_sustento,nombre_archivo:doc.nombre_archivo});
    archivosPorIncidencia.set(doc.id_incidencia,lista);
  }
  const esPropietario = Boolean(demoPropio);
  const pendientes = registros.filter(r => r.estado === "PENDIENTE").length;
  const pendientesRevisables = registros.filter(r => r.estado === "PENDIENTE" && r.puede_revisar).length;

  const mensajes: Record<string, string> = {
    revisado: "La decisión se registró con auditoría.",
    invalido: "Revisa la decisión y escribe un motivo para observar o rechazar.",
    delegado: "Invitación enviada. El revisor deberá aceptarla antes de obtener acceso.",
    invitacion_aceptada: "Aceptaste la invitación y ya puedes revisar las incidencias asignadas.",
    invitacion_rechazada: "La invitación fue rechazada sin conceder acceso.",
    invitacion_invalida: "No se pudo identificar la invitación.",
    invitacion_error: "No se pudo responder a esa invitación.",
    revocado: "Se revocó el permiso de revisión.",
    delegacion_invalida: "Introduce un correo válido y una acción.",
    delegacion_error: "No se pudo autorizar o revocar. La cuenta debe existir y tener el correo confirmado.",
    error: "La decisión no se pudo guardar. Verifica que el expediente esté pendiente y tengas autorización.",
  };

  return (
    <main className="min-h-screen bg-slate-100 px-5 py-8 text-slate-900">
      <div className="mx-auto max-w-5xl space-y-6">
        <nav className="flex flex-wrap gap-x-6 gap-y-2" aria-label="Navegación de revisión">
          <Link href="/dashboard" className="text-sm font-semibold text-blue-700 underline">
            Volver al panel
          </Link>
          <Link href="/demo/sustentos" className="text-sm font-semibold text-blue-700 underline">
            Consultar archivos de sustento
          </Link>
        </nav>
        <header>
          <p className="text-sm font-bold text-blue-700">CONTROL INTERNO · DEMOSTRACIÓN</p>
          <h1 className="mt-2 text-3xl font-bold">Revisión de incidencias</h1>
          <p className="mt-2 text-slate-600">
            Quien registra una incidencia no puede aprobarla. El propietario
            designa una cuenta revisora distinta. La revisión no constituye
            autorización legal de descuentos salariales.
          </p>
        </header>

        {estado && mensajes[estado] && (
          <p role={["revisado", "delegado", "revocado"].includes(estado) ? "status" : "alert"}
            className="rounded-xl bg-blue-50 p-4 text-blue-900">
            {mensajes[estado]}
          </p>
        )}

        {(invitaciones ?? []).length > 0 && (
          <section className="rounded-2xl border border-amber-200 bg-white p-6 shadow-sm">
            <h2 className="text-xl font-bold">Invitaciones pendientes</h2>
            <p className="mt-2 text-sm text-slate-600">
              Otra cuenta te propuso revisar incidencias de demostración.
              No tendrás acceso a sus registros hasta aceptar expresamente.
            </p>
            {(invitaciones ?? []).map(inv=>(
              <form action={responderInvitacion} key={inv.id_demo}
                className="mt-4 flex flex-wrap items-center gap-3 rounded-lg border p-4">
                <input type="hidden" name="id_demo" value={inv.id_demo}/>
                <span className="flex-1 text-xs text-slate-500">
                  Entorno: {inv.id_demo}
                </span>
                <button type="submit" name="respuesta" value="ACEPTAR"
                  className="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white">
                  Aceptar
                </button>
                <button type="submit" name="respuesta" value="RECHAZAR"
                  className="rounded-lg border px-4 py-2 font-semibold">
                  Rechazar
                </button>
              </form>
            ))}
          </section>
        )}

        {esPropietario && (
          <section className="rounded-2xl border border-blue-200 bg-white p-6 shadow-sm">
            <h2 className="text-xl font-bold">Delegar revisión en otra cuenta</h2>
            <p className="mt-2 text-sm text-slate-600">
              Solo el propietario puede autorizar o revocar revisores.
              La cuenta debe estar registrada y tener su correo confirmado.
              La delegación da acceso únicamente a la cola de incidencias
              de esta demostración, no a la administración global ni a las planillas.
            </p>
            <form action={designarRevisor}
              className="mt-5 flex flex-wrap items-end gap-3">
              <label className="flex min-w-[240px] flex-1 flex-col gap-2 text-sm">
                Correo del revisor
                <input name="correo" type="email" required maxLength={254}
                  className="rounded-lg border p-3"
                  placeholder="revisor@ejemplo.com" />
              </label>
              <button type="submit" name="accion" value="AUTORIZAR"
                className="rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white">
                Autorizar revisor
              </button>
              <button type="submit" name="accion" value="REVOCAR"
                className="rounded-lg border border-slate-400 px-5 py-3 font-semibold">
                Revocar
              </button>
            </form>
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950" role="status">
              {invitacionesPorAceptar > 0 ? (
                <p><strong>{invitacionesPorAceptar} invitación{invitacionesPorAceptar === 1 ? "" : "es"} pendiente{invitacionesPorAceptar === 1 ? "" : "s"}.</strong> La otra persona debe iniciar sesión en otro navegador, abrir esta misma sección y pulsar «Aceptar». Hasta entonces no podrá revisar.</p>
              ) : revisoresAceptados > 0 ? (
                <p><strong>{revisoresAceptados} revisor{revisoresAceptados === 1 ? "" : "es"} autorizado{revisoresAceptados === 1 ? "" : "s"}.</strong> Solo esa cuenta podrá aprobar incidencias que no haya registrado.</p>
              ) : (
                <p><strong>Primero autoriza un revisor.</strong> Escribe el correo de otra cuenta ya registrada y verificada. Después, esa cuenta deberá aceptar la invitación.</p>
              )}
            </div>
            <p className="mt-3 text-xs text-slate-500">
              Esta cuenta solo puede registrar y consultar sus incidencias; no puede aprobarlas.
            </p>
          </section>
        )}

        <section className="rounded-2xl bg-white p-5 shadow-sm">
          <form method="get" className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-2 text-sm">
              Mes a consultar
              <input type="month" name="periodo" defaultValue={periodo}
                required className="rounded-lg border p-3" />
            </label>
            <button type="submit"
              className="rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white">
              Consultar
            </button>
          </form>
          <div className="mt-4 flex flex-wrap gap-5 text-sm">
            <p>Registros del mes: <strong>{registros.length}</strong></p>
            <p>Pendientes: <strong>{pendientes}</strong></p>
            {pendientesRevisables > 0 && (
              <p className="font-semibold text-blue-700">Puedes revisar: {pendientesRevisables}</p>
            )}
          </div>
        </section>

        {error ? (
          <p role="alert" className="rounded-xl bg-amber-50 p-5 text-amber-900">
            No hay una demostración activa propia o un permiso de revisión vigente.
            Solicita al propietario que autorice tu cuenta para este entorno.
          </p>
        ) : registros.length === 0 ? (
          <p className="rounded-xl bg-white p-6">
            No hay incidencias en este periodo.
          </p>
        ) : (
          <div className="space-y-4">
            {registros.map(i => (
              <article key={i.id_incidencia}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold">{i.trabajador}</h2>
                    <p className="mt-1 text-sm text-slate-600">
                      {i.fecha} · {tipos[i.tipo] ?? i.tipo}
                      {i.minutos_tardanza == null ? "" : ` · ${i.minutos_tardanza} min`}
                    </p>
                    <p className="mt-2 text-sm">{i.observacion || "Sin observación"}</p>
                    <div className="mt-3 flex flex-wrap gap-3">
                      {(archivosPorIncidencia.get(i.id_incidencia)??[]).map(doc=>(
                        <Link key={doc.id_sustento}
                          href={`/demo/sustentos/archivo/${doc.id_sustento}`}
                          className="text-sm font-semibold text-blue-700 underline">
                          Documento: {doc.nombre_archivo}
                        </Link>
                      ))}
                      {(archivosPorIncidencia.get(i.id_incidencia)??[]).length===0&&(
                        <span className="text-xs text-slate-500">
                          Sin archivos de sustento
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="h-fit rounded-full bg-slate-100 px-3 py-1 text-sm font-semibold">
                    {decisiones[i.estado] ?? i.estado}
                  </span>
                </div>

                {i.estado === "PENDIENTE" && i.puede_revisar ? (
                  <form action={revisarIncidencia}
                    className="mt-4 grid gap-3 border-t pt-4 sm:grid-cols-3">
                    <input type="hidden" name="id_incidencia" value={i.id_incidencia} />
                    <label className="flex flex-col gap-2 text-sm">
                      Decisión
                      <select name="decision" className="rounded-lg border p-3" required>
                        <option value="APROBADA">Aprobar registro</option>
                        <option value="OBSERVADA">Solicitar sustento</option>
                        <option value="RECHAZADA">Rechazar registro</option>
                      </select>
                    </label>
                    <label className="flex flex-col gap-2 text-sm sm:col-span-2">
                      Motivo de la decisión
                      <input name="comentario" maxLength={500}
                        placeholder="Motivo para observar o rechazar"
                        className="rounded-lg border p-3" />
                    </label>
                    <button type="submit"
                      className="rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white sm:col-span-3">
                      Guardar decisión auditada
                    </button>
                  </form>
                ) : (
                  <p className="mt-3 text-sm text-slate-600">
                    {i.comentario || (i.estado === "PENDIENTE"
                      ? (i.puede_delegar
                        ? "Esta cuenta no puede autoaprobar. El revisor invitado debe aceptar y entrar desde su sesión."
                        : "En espera de un revisor autorizado o de que se complete la invitación.")
                      : "Decisión archivada; no puede sobrescribirse.")}
                  </p>
                )}
              </article>
            ))}
          </div>
        )}
        <p className="text-xs text-slate-500">
          Esta demostración no dispone todavía de expedientes documentales, firmas
          laborales ni reglas legales para descontar remuneraciones.
        </p>
      </div>
    </main>
  );
}

export default function RevisionIncidenciasPage(props: Props) {
  return (
    <Suspense fallback={<main className="p-8">Cargando incidencias...</main>}>
      <Contenido {...props} />
    </Suspense>
  );
}
