import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "../../../lib/supabase/server";
import FormularioPension from "./formulario-pension";

async function Contenido() {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");

  const { data: demo, error: demoError } = await supabase
    .from("entornos_demo")
    .select("id_demo")
    .eq("id_usuario", user.id)
    .maybeSingle();

  if (demoError) throw new Error("No se pudo consultar tu demo.");

  const { data: habilitado, error: permisoError } =
    await supabase.rpc("puede_usar_demo");
  if (permisoError) throw new Error("No se pudo comprobar la vigencia de la prueba.");

  const { data: tasas, error: tasasError } = await supabase
    .from("parametros_laborales_versiones")
    .select("id_version")
    .eq("estado", "APROBADO")
    .limit(1);
  if (tasasError) throw new Error("No se pudo comprobar la aprobación de tasas.");

  const { data: trabajadores, error: trabajadoresError } = demo
    ? await supabase.from("demo_trabajadores")
        .select("id_trabajador,nombres,apellidos,sistema_pension")
        .eq("id_demo", demo.id_demo)
        .order("apellidos")
    : { data: [], error: null };

  if (trabajadoresError) throw new Error("No se pudo consultar tus trabajadores.");

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900">
      <div className="mx-auto max-w-3xl">
        <Link href="/dashboard" className="text-blue-700 underline">
          Volver al panel
        </Link>
        <h1 className="mt-6 text-3xl font-bold">Motor pensionario ONP / AFP</h1>
        <p className="mt-2 text-slate-600">
          Consulta los descuentos estimados sin modificar las planillas guardadas.
        </p>

        {!demo ? (
          <p className="mt-6 rounded-xl bg-amber-50 p-5">
            Primero activa la demostración desde tu panel.
          </p>
        ) : habilitado !== true ? (
          <p className="mt-6 rounded-xl bg-amber-50 p-5">
            La prueba gratuita venció. Tus datos siguen disponibles,
            pero no puedes realizar simulaciones nuevas.
          </p>
        ) : !tasas?.length ? (
          <p className="mt-6 rounded-xl bg-amber-50 p-5">
            Las tasas laborales siguen pendientes de aprobación.
            Por seguridad, el motor no presenta cálculos definitivos todavía.
          </p>
        ) : !(trabajadores?.length) ? (
          <p className="mt-6 rounded-xl bg-amber-50 p-5">
            Registra un trabajador para comenzar.
          </p>
        ) : (
          <FormularioPension trabajadores={trabajadores} />
        )}
        <Link href="/demo/trabajadores"
          className="mt-6 inline-block text-blue-700 underline">
          Ver trabajadores y sistemas de pensiones
        </Link>
      </div>
    </main>
  );
}

export default function PensionesPage() {
  return (
    <Suspense fallback={<main className="p-8">Cargando simulador...</main>}>
      <Contenido />
    </Suspense>
  );
}
