
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import { createClient } from "../../lib/supabase/server";
import LogoutButton from "./logout-button";
import StartTrialButton from "./start-trial-button";

// Se ejecuta durante la petición, no en el prerenderizado.
async function DashboardContent() {
  await connection();

  const supabase = await createClient();

  // 1. Verificar identidad del usuario
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  // La administración laboral es global e independiente del rol empresarial.
  const { data: esAdministrador, error: adminError } =
    await supabase.rpc("es_aprobador_laboral");

  if (adminError) {
    throw new Error("No se pudo verificar el acceso administrativo.");
  }

  // 2. Consultar asignación empresarial
  const {
    data: asignacion,
    error: asignacionError,
  } = await supabase
    .from("empresa_usuarios")
    .select("id_empresa, id_rol")
    .eq("id_usuario", user.id)
    .limit(1)
    .maybeSingle();

  if (asignacionError) {
    throw new Error(
      "No se pudo verificar la asignación empresarial."
    );
  }

  let nombreEmpresa = "SIN EMPRESA";
  let nombreRol = "SIN ROL";
  let empresaVerificada = false;

  // 3. Consultar empresa y rol
  if (asignacion) {
    const [empresaResultado, rolResultado] =
      await Promise.all([
        supabase
          .from("empresas")
          .select("razon_social, estado_verificacion")
          .eq("id_empresa", asignacion.id_empresa)
          .single(),

        supabase
          .from("roles")
          .select("nombre")
          .eq("id_rol", asignacion.id_rol)
          .single(),
      ]);

    if (
      empresaResultado.error ||
      rolResultado.error ||
      !empresaResultado.data ||
      !rolResultado.data
    ) {
      throw new Error(
        "No se pudo verificar la empresa o el rol."
      );
    }

    nombreEmpresa = empresaResultado.data.razon_social;
    nombreRol = rolResultado.data.nombre;

    empresaVerificada =
      empresaResultado.data.estado_verificacion ===
      "VERIFICADA";
  }

  // 4. Consultar prueba gratuita
  const {
    data: prueba,
    error: pruebaError,
  } = await supabase
    .from("entornos_demo")
    .select("fecha_inicio, fecha_vencimiento")
    .eq("id_usuario", user.id)
    .maybeSingle();

  if (pruebaError) {
    throw new Error(
      "No se pudo consultar la prueba gratuita."
    );
  }

  // 5. Calcular vigencia durante la petición
  const fechaVencimiento = prueba
    ? new Date(prueba.fecha_vencimiento)
    : null;

  const ahora = new Date();

  const pruebaActiva =
    fechaVencimiento !== null &&
    fechaVencimiento.getTime() > ahora.getTime();

  const diasRestantes = fechaVencimiento
    ? Math.max(
        0,
        Math.ceil(
          (fechaVencimiento.getTime() -
            ahora.getTime()) /
            (1000 * 60 * 60 * 24)
        )
      )
    : 0;

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900">
      <div className="mx-auto max-w-4xl rounded-2xl bg-white p-8 shadow">
        <h1 className="text-3xl font-bold">
          Panel de PlanillaFácil Perú
        </h1>

        <p className="mt-3 text-slate-600">
          Bienvenido al sistema de gestión de planillas.
        </p>

        {/* INFORMACIÓN DEL USUARIO */}
        <div className="mt-6 space-y-4">
          <div className="rounded-xl bg-blue-50 p-4">
            <p className="text-sm font-medium text-blue-700">
              Usuario autenticado
            </p>
            <p className="mt-1 break-all text-blue-950">
              {user.email}
            </p>
          </div>

          <div className="rounded-xl bg-slate-100 p-4">
            <p className="text-sm font-medium text-slate-600">
              Rol asignado
            </p>
            <p className="mt-1 text-lg font-semibold">
              {nombreRol}
            </p>
          </div>

          <div className="rounded-xl bg-slate-100 p-4">
            <p className="text-sm font-medium text-slate-600">
              Empresa
            </p>
            <p className="mt-1 text-lg font-semibold">
              {nombreEmpresa}
            </p>
          </div>
        </div>

        {/* ESTADO DE LA EMPRESA */}
        {!asignacion ? (
          <div
            role="status"
            className="mt-6 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-900"
          >
            Tu cuenta todavía no tiene una empresa asignada.
            Puedes explorar la demostración gratuita mientras
            completas el proceso de registro.
          </div>
        ) : !empresaVerificada ? (
          <div
            role="status"
            className="mt-6 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-900"
          >
            Tu empresa está pendiente de verificación.
            Las operaciones laborales reales todavía
            no están habilitadas.
          </div>
        ) : (
          <div
            role="status"
            className="mt-6 rounded-xl border border-green-200 bg-green-50 p-4 text-green-900"
          >
            Empresa verificada.
          </div>
        )}

        {/* PRUEBA GRATUITA */}
        <section className="mt-8 rounded-2xl border border-blue-200 bg-blue-50 p-6">
          <h2 className="text-xl font-bold text-blue-950">
            Prueba gratuita de PlanillaFácil
          </h2>

          {!prueba ? (
            <>
              <p className="mt-2 text-blue-800">
                Activa tus 14 días gratuitos para explorar
                las funciones de demostración.
              </p>
              <StartTrialButton />
            </>
          ) : pruebaActiva ? (
            <>
              <p className="mt-3 text-lg font-semibold text-green-700">
                Prueba activa
              </p>

              <p className="mt-2 text-blue-900">
                Días restantes: {diasRestantes}
              </p>

              <p className="mt-2 text-sm text-blue-800">
                Fecha de vencimiento:{" "}
                {fechaVencimiento?.toLocaleDateString(
                  "es-PE",
                  {
                    timeZone: "America/Lima",
                    day: "2-digit",
                    month: "2-digit",
                    year: "numeric",
                  }
                )}
              </p>

              <a
                href="/demo/trabajadores"
                className="mt-5 inline-block rounded-xl bg-blue-700 px-5 py-3 font-semibold text-white hover:bg-blue-800"
              >
                Gestionar trabajadores de demostración
              </a>
              <a
                href="/demo/pensiones"
                className="ml-3 mt-5 inline-block rounded-xl border border-blue-300 bg-white px-5 py-3 font-semibold text-blue-900 hover:bg-blue-50"
              >
                Simular ONP / AFP
              </a>
            </>
          ) : (
            <>
              <p className="mt-3 font-semibold text-red-700">
                Tu prueba gratuita ha finalizado.
              </p>
              <p className="mt-2 text-blue-800">
                Conservamos tus datos ficticios,
                pero no puedes registrar nuevos trabajadores
                hasta contar con acceso autorizado.
              </p>

              <a
                href="/demo/trabajadores"
                className="mt-5 inline-block rounded-xl border border-blue-300 bg-white px-5 py-3 font-semibold text-blue-900"
              >
                Consultar mis datos de demostración
              </a>
            </>
          )}
        </section>

        {esAdministrador === true && (
          <section className="mt-8 rounded-2xl border border-blue-200 bg-white p-6">
            <h2 className="text-xl font-bold text-slate-900">
              Administración global de PlanillaFácil
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Tu cuenta puede revisar y aprobar tasas laborales.
              Este permiso es independiente de la pertenencia a una empresa.
            </p>
            <a
              href="/admin/parametros"
              className="mt-4 inline-block rounded-xl bg-blue-700 px-5 py-3 font-semibold text-white hover:bg-blue-800"
            >
              Revisar tasas ONP / AFP
            </a>
          </section>
        )}

        {/* CIERRE DE SESIÓN */}
        <LogoutButton />
      </div>
    </main>
  );
}

// Suspense permite renderizar el contenido dinámico
// durante la petición y evita el error de prerenderizado.
export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-slate-100 p-8">
          <p className="text-slate-600">
            Cargando PlanillaFácil Perú...
          </p>
        </main>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
