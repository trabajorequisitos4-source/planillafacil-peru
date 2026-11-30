
import { Suspense } from "react";
import Link from "next/link";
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


  // Consultas acotadas al entorno del usuario; RLS aplica en cada tabla.
  const { data: entorno, error: entornoError } = await supabase.from("entornos_demo")
    .select("id_demo").eq("id_usuario", user.id).maybeSingle();
  if (entornoError) throw new Error("No se pudo cargar tu demostración.");

  let cantidadPersonal = 0;
  let cantidadPlanillas = 0;
  let cantidadIncidencias = 0;
  let ultimosTrabajadores: { nombres: string; apellidos: string; cargo: string }[] = [];

  if (entorno) {
    const [personal, planillas, incidencias, recientes] = await Promise.all([
      supabase.from("demo_trabajadores").select("id_trabajador", { count: "exact", head: true }).eq("id_demo", entorno.id_demo),
      supabase.from("demo_planillas").select("id_planilla", { count: "exact", head: true }).eq("id_demo", entorno.id_demo),
      supabase.from("demo_incidencias_asistencia").select("id_incidencia", { count: "exact", head: true }).eq("id_demo", entorno.id_demo),
      supabase.from("demo_trabajadores").select("nombres,apellidos,cargo").eq("id_demo", entorno.id_demo).order("fecha_creacion", { ascending: false }).limit(3),
    ]);
    if (personal.error || planillas.error || incidencias.error || recientes.error) {
      throw new Error("No se pudieron cargar los indicadores de tu espacio.");
    }
    cantidadPersonal = personal.count ?? 0;
    cantidadPlanillas = planillas.count ?? 0;
    cantidadIncidencias = incidencias.count ?? 0;
    ultimosTrabajadores = recientes.data ?? [];
  }
  const avance = Number(cantidadPersonal > 0) + Number(cantidadPlanillas > 0);
  const siguientePaso = !entorno
    ? { titulo: "Activa tu demostración", descripcion: "Empieza con datos ficticios.", ruta: "#activar-demo", boton: "Activar" }
    : cantidadPersonal === 0
      ? { titulo: "Agrega tu primer trabajador", descripcion: "Registra una persona ficticia para empezar.", ruta: "/demo/trabajadores", boton: "Ir a personal" }
      : cantidadPlanillas === 0
        ? { titulo: "Prepara una planilla de práctica", descripcion: "Revisa tu equipo y los datos pendientes.", ruta: "/demo/preparar-planilla", boton: "Comenzar guía" }
        : { titulo: "Continúa con tus cálculos", descripcion: "Revisa incidencias y conceptos pendientes.", ruta: "/demo/preparar-planilla", boton: "Continuar" };
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900">
      <div className="mx-auto max-w-5xl space-y-8">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-blue-700">PLANILLAFÁCIL PERÚ</p>
            <h1 className="mt-1 text-3xl font-bold">¿Qué deseas hacer hoy?</h1>
            <p className="mt-2 text-slate-600">
              Empieza por un paso. No necesitas conocer términos contables para explorar.
            </p>
          </div>
          <LogoutButton />
        </header>


        <section className="grid gap-5 lg:grid-cols-[1.65fr_1fr]" aria-label="Tu resumen de demostración">
          <div className="rounded-3xl border border-[#e8eaf3] bg-white p-6 shadow-sm sm:p-8">
            <p className="text-xs font-extrabold uppercase tracking-widest text-[#4a55db]">Panel de trabajo</p>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight">¡Hola! Este es tu resumen</h2>
            <p className="mt-2 text-sm text-slate-500">Datos de práctica asociados exclusivamente a tu cuenta.</p>
            <div className="mt-6 grid grid-cols-3 gap-2 sm:gap-3">
              {[
                { nombre: "Trabajadores", numero: cantidadPersonal, ruta: "/demo/trabajadores", tono: "bg-indigo-50 text-indigo-700" },
                { nombre: "Planillas demo", numero: cantidadPlanillas, ruta: "/demo/planillas", tono: "bg-cyan-50 text-cyan-800" },
                { nombre: "Incidencias", numero: cantidadIncidencias, ruta: "/demo/asistencias", tono: "bg-violet-50 text-violet-700" },
              ].map((item) => (
                <Link key={item.nombre} href={item.ruta} className={`rounded-2xl p-3 transition hover:shadow-sm sm:p-5 ${item.tono}`}>
                  <p className="text-[11px] font-semibold sm:text-sm">{item.nombre}</p>
                  <p className="mt-3 text-3xl font-extrabold">{item.numero}</p>
                  <p className="mt-2 text-xs font-medium">Explorar →</p>
                </Link>
              ))}
            </div>
          </div>
          <div className="rounded-3xl border border-[#e8eaf3] bg-white p-6 shadow-sm sm:p-8">
            <h2 className="text-lg font-extrabold">Tu siguiente paso</h2>
            <p className="mt-3 text-xs font-semibold text-[#4a55db]">{avance} de 2 hitos completados</p>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-indigo-50">
              <div className="h-full rounded-full bg-[#4a55db]" style={{ width: `${avance * 50}%` }} />
            </div>
            <h3 className="mt-7 text-base font-bold">{siguientePaso.titulo}</h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">{siguientePaso.descripcion}</p>
            <Link href={siguientePaso.ruta} className="mt-5 inline-block rounded-xl bg-[#4a55db] px-5 py-3 text-sm font-bold text-white hover:bg-[#3944bb]">{siguientePaso.boton} →</Link>
          </div>
        </section>
        <section className="grid gap-5 md:grid-cols-2">
          <div className="rounded-3xl border border-[#e8eaf3] bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-extrabold">Personal reciente</h2>
              <Link href="/demo/trabajadores" className="text-xs font-bold text-indigo-700 hover:underline">Ver todos →</Link>
            </div>
            {ultimosTrabajadores.length ? (
              <div className="mt-4 divide-y divide-slate-100">
                {ultimosTrabajadores.map((persona, i) => (
                  <div key={i} className="flex items-center gap-3 py-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">{persona.nombres.slice(0,1)}{persona.apellidos.slice(0,1)}</span>
                    <div><p className="text-sm font-bold">{persona.nombres} {persona.apellidos}</p><p className="text-xs text-slate-500">{persona.cargo}</p></div>
                  </div>
                ))}
              </div>
            ) : <p className="mt-5 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">Aún no registras trabajadores ficticios. Puedes comenzar desde «Mi personal».</p>}
          </div>
          <div className="rounded-3xl border border-[#e8eaf3] bg-white p-6 shadow-sm">
            <h2 className="text-lg font-extrabold">Accesos rápidos</h2>
            <nav aria-label="Accesos rápidos" className="mt-4 grid gap-2">
              <Link href="/demo/preparar-planilla" className="rounded-xl bg-indigo-50 px-4 py-3 text-sm font-semibold text-indigo-700 hover:bg-indigo-100">▤ &nbsp; Preparar planilla paso a paso →</Link>
              <Link href="/demo/resumen-pensiones" className="rounded-xl bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-100">◉ &nbsp; Conceptos ONP y AFP →</Link>
              <Link href="/ayuda" className="rounded-xl bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-100">? &nbsp; Preguntas y ayuda →</Link>
            </nav>
          </div>
        </section>

        {!prueba ? (
          <section id="activar-demo" className="rounded-2xl border border-blue-200 bg-white p-6 shadow-sm">
            <h2 className="text-xl font-bold">Activa tu demostración</h2>
            <p className="mt-2 text-slate-600">
              Usa datos ficticios para conocer el sistema durante 14 días.
            </p>
            <StartTrialButton />
          </section>
        ) : !pruebaActiva ? (
          <div role="status" className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-900">
            La demostración ha vencido. Puedes consultar los datos ya registrados,
            pero no guardar trabajadores ni crear simulaciones nuevas.
          </div>
        ) : (
          <div role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-3 text-sm text-emerald-900">
            Demostración activa · {diasRestantes} días restantes · Datos de práctica
          </div>
        )}

        <section className="rounded-2xl border border-blue-200 bg-blue-50 p-6">
          <h2 className="text-xl font-bold text-blue-950">¿Es la primera vez que usas PlanillaFácil?</h2>
          <p className="mt-2 text-sm leading-relaxed text-blue-900">
            Te acompañamos para revisar trabajadores, asistencias y cálculos
            de práctica, sin mostrarte herramientas difíciles.
          </p>
          <a href="/demo/preparar-planilla"
            className="mt-4 inline-block rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white hover:bg-blue-800">
            Comenzar la guía paso a paso
          </a>
        </section>

        <section aria-labelledby="pasos" className="space-y-4">
          <div>
            <h2 id="pasos" className="text-xl font-bold">Tus tres pasos principales</h2>
            <p className="mt-1 text-sm text-slate-600">
              Puedes regresar aquí cuando quieras. Todo lo que hagas en la demostración
              es independiente de una planilla oficial.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            <a href="/demo/trabajadores"
              className="group flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-blue-300 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600">
              <span className="mb-5 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-blue-100 text-lg font-bold text-blue-800">
                1
              </span>
              <h3 className="text-xl font-bold">Mi personal</h3>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-600">
                Agrega trabajadores y revisa su sueldo y sistema de pensiones.
              </p>
              <span className="mt-5 text-sm font-semibold text-blue-700 group-hover:underline">
                Ver trabajadores →
              </span>
            </a>
            <a href="/demo/asistencias"
              className="group flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-blue-300 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600">
              <span className="mb-5 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-blue-100 text-lg font-bold text-blue-800">
                2
              </span>
              <h3 className="text-xl font-bold">Asistencias</h3>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-600">
                Registra tardanzas, permisos y otros eventos, sin descontar sueldos automáticamente.
              </p>
              <span className="mt-5 text-sm font-semibold text-blue-700 group-hover:underline">
                Revisar asistencias →
              </span>
            </a>
            <a href="/demo/resumen-sueldo"
              className="group flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-blue-300 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600">
              <span className="mb-5 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-blue-100 text-lg font-bold text-blue-800">
                3
              </span>
              <h3 className="text-xl font-bold">Resumen de sueldos</h3>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-600">
                Mira cuánto queda después de ONP o AFP, explicado sin tecnicismos.
              </p>
              <span className="mt-5 text-sm font-semibold text-blue-700 group-hover:underline">
                Ver resumen de práctica →
              </span>
            </a>
          </div>
        </section>

        <div className="text-sm font-semibold text-blue-700">
          <a href="/ayuda" className="underline">¿Qué significan ONP, AFP, EsSalud y los demás términos?</a>
        </div>

        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
          <h2 className="font-bold text-amber-950">Importante sobre los cálculos</h2>
          <p className="mt-2 text-sm leading-relaxed text-amber-900">
            El sistema todavía está en desarrollo. Los resultados son ejemplos de aprendizaje,
            no montos autorizados para pagar trabajadores, declarar impuestos o emitir boletas oficiales.
          </p>
        </section>

        <details className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          <summary className="cursor-pointer rounded-2xl p-5 font-semibold hover:bg-slate-50">
            Herramientas avanzadas y configuración
            <span className="ml-2 text-sm font-normal text-slate-500">Opcional</span>
          </summary>
          <div className="space-y-6 border-t border-slate-100 p-5">
            <div>
              <h3 className="font-bold">Calculadoras y controles</h3>
              <nav aria-label="Herramientas avanzadas" className="mt-3 grid gap-3 sm:grid-cols-2">
                <a href="/demo/resumen-pensiones" className="rounded-lg border p-3 text-blue-700 hover:bg-slate-50">Resumen ONP y AFP</a>
                <a href="/demo/planillas" className="rounded-lg border p-3 text-blue-700 hover:bg-slate-50">Historial y simulación de planillas</a>
                <a href="/demo/motor-laboral" className="rounded-lg border p-3 text-blue-700 hover:bg-slate-50">Laboratorio de cálculos laborales</a>
                <a href="/demo/control-calidad" className="rounded-lg border p-3 text-blue-700 hover:bg-slate-50">Control de calidad mensual</a>
                <a href="/demo/conceptos-laborales" className="rounded-lg border p-3 text-blue-700 hover:bg-slate-50">Reglas laborales en revisión</a>
                <a href="/demo/revision-incidencias" className="rounded-lg border p-3 text-blue-700 hover:bg-slate-50">Revisión de incidencias</a>
                <a href="/demo/jornadas" className="rounded-lg border p-3 text-blue-700 hover:bg-slate-50">Configuración de horarios</a>
              </nav>
            </div>
            <div className="border-t pt-4">
              <h3 className="font-bold">Datos de tu cuenta</h3>
              <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                <div><dt className="text-slate-500">Correo</dt>
                  <dd className="break-all font-medium">{user.email}</dd></div>
                <div><dt className="text-slate-500">Rol</dt>
                  <dd className="font-medium">{nombreRol}</dd></div>
                <div><dt className="text-slate-500">Empresa</dt>
                  <dd className="font-medium">{nombreEmpresa}</dd></div>
                <div><dt className="text-slate-500">Validación</dt>
                  <dd className="font-medium">{empresaVerificada ? "Verificada" : "Pendiente"}</dd></div>
              </dl>
              {!asignacion && <p className="mt-3 text-sm text-amber-900">
                Todavía no tienes una empresa asignada. Puedes usar la demostración.
              </p>}
              {asignacion && !empresaVerificada && <p className="mt-3 text-sm text-amber-900">
                Tu empresa todavía requiere validación para operar con datos reales.
              </p>}
            </div>
            {esAdministrador === true && (
              <a href="/admin/parametros"
                className="inline-block rounded-lg border border-blue-300 px-4 py-3 font-semibold text-blue-700">
                Administración de tasas ONP y AFP
              </a>
            )}
          </div>
        </details>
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
