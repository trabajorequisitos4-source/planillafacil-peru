
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import { createClient } from "../../lib/supabase/server";
import LogoutButton from "./logout-button";
import DashboardQuickActions from "./quick-actions";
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

  // Centro de notificaciones dentro de la aplicación (sin SMTP).
  // El backend solo devuelve invitaciones empresariales dirigidas al correo
  // verificado de la sesión y la política RLS filtra revisiones asignadas.
  // Consultas independientes en paralelo para esperar un solo viaje a la base.
  const [invitacionesEmpresa, invitacionesRevision, administrador, asignacionesRes, pruebaRes] = await Promise.all([
    supabase.rpc("listar_mis_invitaciones_empresa"),
    supabase.from("demo_revisores_autorizados")
      .select("id_demo")
      .eq("id_revisor", user.id)
      .eq("activo", true)
      .is("aceptado_en", null),
    supabase.rpc("es_aprobador_laboral"),
    supabase.from("empresa_usuarios")
      .select("id_empresa, id_rol")
      .eq("id_usuario", user.id)
      .order("id_empresa", { ascending: true }),
    supabase.from("entornos_demo")
      .select("id_demo, fecha_inicio, fecha_vencimiento")
      .eq("id_usuario", user.id)
      .maybeSingle(),
  ]);
  if (invitacionesEmpresa.error || invitacionesRevision.error) {
    throw new Error("No se pudieron consultar las invitaciones de tu cuenta.");
  }
  const numeroInvitacionesEmpresa = (invitacionesEmpresa.data ?? []).length;
  const numeroInvitacionesRevision = (invitacionesRevision.data ?? []).length;
  const invitacionesPendientes = numeroInvitacionesEmpresa + numeroInvitacionesRevision;

  // La administración laboral es global e independiente del rol empresarial.
  const { data: esAdministrador, error: adminError } = administrador;

  if (adminError) {
    throw new Error("No se pudo verificar el acceso administrativo.");
  }

  // 2. Asignación empresarial
  const { data: asignaciones, error: asignacionError } = asignacionesRes;

  // La demo sigue siendo personal. No existe una empresa activa global:
  // mostrar la primera como referencia, con vínculo explícito a todas.
  const totalEmpresas = (asignaciones ?? []).length;
  const asignacion = (asignaciones ?? [])[0] ?? null;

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

  // 4. Prueba de demostración
  const { data: prueba, error: pruebaError } = pruebaRes;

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
  const entorno = prueba;

  let cantidadPersonal = 0;
  let cantidadPlanillas = 0;
  let cantidadIncidencias = 0;
  let pensionesSinConfigurar = 0;
  let alertasLegales: { tema: string; siguiente_paso: string; estado: string }[] = [];
  let avisoMotor: string | null = null;
  let ultimosTrabajadores: { nombres: string; apellidos: string; cargo: string }[] = [];

  if (entorno) {
    const [personal, planillas, incidencias, recientes, sinPension] = await Promise.all([
      supabase.from("demo_trabajadores").select("id_trabajador", { count: "exact", head: true }).eq("id_demo", entorno.id_demo),
      supabase.from("demo_planillas").select("id_planilla", { count: "exact", head: true }).eq("id_demo", entorno.id_demo),
      supabase.from("demo_incidencias_asistencia").select("id_incidencia", { count: "exact", head: true }).eq("id_demo", entorno.id_demo),
      supabase.from("demo_trabajadores").select("nombres,apellidos,cargo").eq("id_demo", entorno.id_demo).order("fecha_creacion", { ascending: false }).limit(3),
      supabase.from("demo_trabajadores").select("id_trabajador", { count: "exact", head: true }).eq("id_demo", entorno.id_demo).eq("sistema_pension", "SIN_ASIGNAR"),
    ]);
    if (personal.error || planillas.error || incidencias.error || recientes.error || sinPension.error) {
      throw new Error("No se pudieron cargar los indicadores de tu espacio.");
    }
    pensionesSinConfigurar = sinPension.count ?? 0;
    cantidadPersonal = personal.count ?? 0;
    cantidadPlanillas = planillas.count ?? 0;
    cantidadIncidencias = incidencias.count ?? 0;
    ultimosTrabajadores = recientes.data ?? [];
    if (cantidadPersonal > 0) {
      const partes = new Intl.DateTimeFormat("en-US", { timeZone: "America/Lima", year: "numeric", month: "2-digit" }).formatToParts(new Date());
      const anio = partes.find(p => p.type === "year")?.value;
      const mes = partes.find(p => p.type === "month")?.value;
      if (anio && mes) {
        const { data: brechas, error: brechasError } = await supabase.rpc("brechas_motor_laboral_demo", {
          p_periodo: `${anio}-${mes}-01`,
          p_id_trabajador: null,
        });
        if (brechasError) {
          avisoMotor = "No fue posible comprobar los requisitos laborales. Abre la guía y revisa el estado antes de simular.";
        } else {
          const pendientes = (brechas ?? []) as { tema: string; siguiente_paso: string; estado: string; listo_para_pago: boolean }[];
          // Evitar avisos repetidos para todos los trabajadores; agrupar por tema.
          alertasLegales = [...new Map(pendientes.filter(b => !b.listo_para_pago && b.siguiente_paso).map(b => [b.tema, {
            tema: b.tema, siguiente_paso: b.siguiente_paso, estado: b.estado,
          }])).values()].slice(0, 4);
        }
      }
    }
  }
  const avance = Number(cantidadPersonal > 0) + Number(cantidadPlanillas > 0);
  const siguientePaso = !entorno
    ? { titulo: "Activa tu demostración", descripcion: "Empieza con datos ficticios.", ruta: "#activar-demo", boton: "Activar" }
    : cantidadPersonal === 0
      ? { titulo: "Agrega tu primer trabajador", descripcion: "Registra una persona ficticia para empezar.", ruta: "/demo/trabajadores", boton: "Ir a personal" }
      : cantidadPlanillas === 0
        ? { titulo: "Prepara una planilla de práctica", descripcion: "Revisa tu equipo y los datos pendientes.", ruta: "/demo/preparar-planilla", boton: "Comenzar guía" }
        : { titulo: "Continúa con tus cálculos", descripcion: "Revisa incidencias y conceptos pendientes.", ruta: "/demo/preparar-planilla", boton: "Continuar" };
  type Aviso = { titulo: string; descripcion: string; href: string; nivel: "atencion" | "informacion" };
  const avisos: Aviso[] = [];
  if (numeroInvitacionesEmpresa>0) {
    avisos.push({
      titulo: `${numeroInvitacionesEmpresa} invitación(es) para unirte a una empresa`,
      descripcion: "Consulta la empresa y tu rol; decide si deseas aceptar desde tu bandeja.",
      href: "/mis-invitaciones", nivel: "atencion",
    });
  }
  if (numeroInvitacionesRevision>0) {
    avisos.push({
      titulo: `${numeroInvitacionesRevision} invitación(es) para revisar incidencias`,
      descripcion: "Una cuenta te delegó una revisión de demostración. Puedes aceptarla o rechazarla.",
      href: "/mis-invitaciones", nivel: "atencion",
    });
  }
  if (!prueba) {
    avisos.push({ titulo: "Activa tu entorno de práctica", descripcion: "Para agregar trabajadores ficticios debes activar una demostración.", href: "#activar-demo", nivel: "atencion" });
  } else if (!pruebaActiva) {
    avisos.push({ titulo: "Tu demostración venció", descripcion: "Puedes consultar información anterior, pero no registrar nuevos datos.", href: "/demo/trabajadores", nivel: "atencion" });
  }
  if (asignacion && !empresaVerificada) {
    avisos.push({ titulo: "Empresa pendiente de validación", descripcion: "Aún no está autorizada para operar con datos laborales reales.", href: "#datos-cuenta", nivel: "atencion" });
  }
  if (entorno && cantidadPersonal === 0) {
    avisos.push({ titulo: "Falta registrar el personal", descripcion: "Agrega trabajadores ficticios antes de preparar tu primera planilla.", href: "/demo/trabajadores", nivel: "atencion" });
  }
  if (pensionesSinConfigurar > 0) {
    avisos.push({ titulo: `${pensionesSinConfigurar} trabajador(es) sin sistema de pensiones`, descripcion: "Revisa ONP o AFP y completa la configuración para la simulación.", href: "/demo/trabajadores", nivel: "atencion" });
  }
  if (entorno && cantidadPersonal > 0 && cantidadPlanillas === 0) {
    avisos.push({ titulo: "Aún no tienes planillas de demostración", descripcion: "Prepara la primera simulación y comprueba sus requisitos.", href: "/demo/preparar-planilla", nivel: "informacion" });
  }
  if (cantidadIncidencias > 0) {
    avisos.push({ titulo: "Revisa las incidencias registradas", descripcion: "Comprueba si los permisos o ausencias requieren sustento o revisión. No se presupone que falte documentación.", href: "/demo/revision-incidencias", nivel: "informacion" });
  }
  if (alertasLegales.length > 0) {
    avisos.push({ titulo: "Hay requisitos laborales por revisar", descripcion: `La guía detectó ${alertasLegales.length} tema(s) diferentes que requieren revisión antes de una planilla oficial.`, href: "/demo/preparar-planilla?paso=3", nivel: "atencion" });
  }
  if (avisoMotor) {
    avisos.push({ titulo: "Verificación legal no disponible", descripcion: avisoMotor, href: "/demo/preparar-planilla", nivel: "atencion" });
  }

  return (
    <main className="min-h-screen bg-canvas px-4 py-8 text-slate-900">
      <div className="mx-auto max-w-5xl space-y-8">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-brand">PLANILLAFÁCIL PERÚ</p>
            <h1 className="mt-1 text-3xl font-bold">¿Qué deseas hacer hoy?</h1>
            <p className="mt-2 break-all text-xs font-medium text-brand">Cuenta activa: {user.email}</p>
            <p className="mt-2 text-slate-600">
              Empieza por un paso. No necesitas conocer términos contables para explorar.
            </p>
          </div>
          <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto sm:flex-nowrap">
            <Link href="/mis-invitaciones"
              aria-label={invitacionesPendientes ? `${invitacionesPendientes} invitaciones pendientes` : "Mis invitaciones"}
              className="inline-flex items-center gap-2 rounded-xl border border-indigo-100 bg-surface px-3 py-2.5 text-sm font-bold text-brand hover:bg-indigo-50">
              <span aria-hidden="true">🔔</span>
              <span>Invitaciones</span>
              {invitacionesPendientes>0 && (
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900">{invitacionesPendientes}</span>
              )}
            </Link>
            <Link href="/cuenta/seguridad"
              className="inline-flex items-center gap-2 rounded-xl border border-indigo-100 bg-surface px-3 py-2.5 text-sm font-bold text-brand hover:bg-indigo-50">
              <span aria-hidden="true">🔒</span>
              <span>Seguridad</span>
            </Link>
            <DashboardQuickActions pendientes={avisos.length} />
            <LogoutButton />
          </div>
        </header>


        <section aria-labelledby="mes-titulo" className="sube overflow-hidden rounded-3xl border border-line bg-surface shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-4 bg-brand p-6 text-white sm:p-8">
            <div>
              <h2 id="mes-titulo" className="text-2xl font-extrabold">La planilla de mi empresa</h2>
              <p className="mt-1 text-sm">Sigue los pasos en orden.</p>
            </div>
            <Link href="/empresas" className="brillo rounded-xl bg-surface px-6 py-3 text-sm font-extrabold text-brand transition hover:scale-105">Empezar →</Link>
          </div>
          <ol className="pasos grid gap-4 p-6 sm:grid-cols-5">
            {[["trabajadores", "Trabajadores"], ["novedades", "Novedades"], ["planillas", "Planillas"], ["boletas", "Boletas"], ["archivos", "Archivos"]].map(([ruta, texto], i) => (
              <li key={ruta} className="entra relative" style={{ animationDelay: `${i * 0.12}s` }}>
                <Link href={asignacion ? `/empresas/${asignacion.id_empresa}/${ruta}` : "/empresas"} className="group flex items-center gap-3 rounded-xl sm:flex-col sm:text-center">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-brand bg-surface font-extrabold text-brand transition group-hover:scale-125 group-hover:bg-brand group-hover:text-white">{i + 1}</span>
                  <span className="text-sm font-bold">{texto}</span>
                </Link>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="tambien-titulo">
          <h2 id="tambien-titulo" className="mb-3 text-lg font-extrabold">También puedes</h2>
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
            {[["/demo/asistencias", "Anotar una falta u hora extra", "Asistencias e incidencias"], ["/demo/trabajadores", "Agregar un trabajador", "O revisar sus datos"], ["/demo/planillas", "Ver una simulación", "Planillas de práctica"], ["/demo/resumen-pensiones", "Entender ONP y AFP", "Conceptos explicados"], ["/ayuda", "Preguntas y ayuda", "Palabras sin tecnicismos"]].map(([href, titulo, detalle], i) => (
              <li key={href} className="entra" style={{ animationDelay: `${i * 0.08}s` }}>
                <Link href={href} className="group flex items-center justify-between gap-3 px-5 py-4 transition-[padding] hover:bg-brand-soft hover:pl-7">
                  <span><span className="block text-sm font-bold">{titulo}</span><span className="block text-xs text-muted">{detalle}</span></span>
                  <span aria-hidden="true" className="text-brand transition-transform group-hover:translate-x-2">→</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section id="pendientes" aria-labelledby="pendientes-titulo" className="rounded-3xl border border-line bg-surface p-6 shadow-sm sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-widest text-brand">Centro de avisos</p>
              <h2 id="pendientes-titulo" className="mt-2 text-2xl font-extrabold tracking-tight">Notificaciones y tareas pendientes</h2>
              <p className="mt-2 text-sm text-slate-600">Se actualizan al abrir el panel según los datos de tu cuenta. No son correos ni alertas push.</p>
            </div>
            <span className={`rounded-full px-3 py-2 text-xs font-bold ${avisos.length ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-800"}`}>
              {avisos.length ? `${avisos.length} aviso(s) por revisar` : "Sin avisos detectados"}
            </span>
          </div>
          {avisos.length ? (
            <ul className="mt-6 grid gap-3 md:grid-cols-2">
              {avisos.map(aviso => (
                <li key={aviso.titulo} className={`rounded-2xl border p-5 ${aviso.nivel === "atencion" ? "border-amber-200 bg-amber-50/60" : "border-indigo-100 bg-brand-soft"}`}>
                  <p className="text-sm font-bold">{aviso.nivel === "atencion" ? "● " : "ⓘ "}{aviso.titulo}</p>
                  <p className="mt-2 text-sm leading-6 text-slate-600">{aviso.descripcion}</p>
                  <Link href={aviso.href} className="mt-3 inline-block text-sm font-semibold text-brand hover:underline">Revisar ahora →</Link>
                </li>
              ))}
            </ul>
          ) : <p className="mt-6 rounded-2xl bg-emerald-50 p-5 text-sm text-emerald-900">No hay nuevos avisos de configuración detectados. Esto no valida el cumplimiento legal de las planillas.</p>}
          {alertasLegales.length > 0 && (
            <details className="mt-5 rounded-2xl border border-line p-4">
              <summary className="cursor-pointer text-sm font-bold">Ver requisitos laborales que necesitan revisión</summary>
              <ul className="mt-4 space-y-3">
                {alertasLegales.map((b, i) => <li key={`${b.tema}-${i}`} className="border-t border-slate-100 pt-3 text-sm"><strong>{b.tema}</strong><p className="mt-1 text-slate-600">{b.siguiente_paso}</p></li>)}
              </ul>
            </details>
          )}
          <p className="mt-5 text-xs text-slate-500">Avisos informativos: no aplican descuentos ni generan pagos automáticamente. Para justificar una incidencia, consulta el flujo de revisión y sustento.</p>
        </section>

        <section className="grid gap-5 lg:grid-cols-[1.65fr_1fr]" aria-label="Tu resumen de demostración">
          <div className="rounded-3xl border border-line bg-surface p-6 shadow-sm sm:p-8">
            <p className="text-xs font-extrabold uppercase tracking-widest text-brand">Panel de trabajo</p>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight">¡Hola! Este es tu resumen</h2>
            <p className="mt-2 text-sm text-slate-500">Datos de práctica asociados exclusivamente a tu cuenta.</p>
            <div className="mt-6 grid grid-cols-3 gap-2 sm:gap-3">
              {[
                { nombre: "Trabajadores", numero: cantidadPersonal, ruta: "/demo/trabajadores", tono: "bg-indigo-50 text-brand" },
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
          <div className="rounded-3xl border border-line bg-surface p-6 shadow-sm sm:p-8">
            <h2 className="text-lg font-extrabold">Tu siguiente paso</h2>
            <p className="mt-3 text-xs font-semibold text-brand">{avance} de 2 hitos completados</p>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-indigo-50">
              <div className="h-full rounded-full bg-brand" style={{ width: `${avance * 50}%` }} />
            </div>
            <h3 className="mt-7 text-base font-bold">{siguientePaso.titulo}</h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">{siguientePaso.descripcion}</p>
            <Link href={siguientePaso.ruta} className="mt-5 inline-block rounded-xl bg-brand px-5 py-3 text-sm font-bold text-white hover:bg-brand-strong">{siguientePaso.boton} →</Link>
          </div>
        </section>
        <section className="grid gap-5">
          <div className="rounded-3xl border border-line bg-surface p-6 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-extrabold">Personal reciente</h2>
              <Link href="/demo/trabajadores" className="text-xs font-bold text-brand hover:underline">Ver todos →</Link>
            </div>
            {ultimosTrabajadores.length ? (
              <div className="mt-4 divide-y divide-slate-100">
                {ultimosTrabajadores.map((persona, i) => (
                  <div key={i} className="flex items-center gap-3 py-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-brand">{persona.nombres.slice(0,1)}{persona.apellidos.slice(0,1)}</span>
                    <div><p className="text-sm font-bold">{persona.nombres} {persona.apellidos}</p><p className="text-xs text-slate-500">{persona.cargo}</p></div>
                  </div>
                ))}
              </div>
            ) : <p className="mt-5 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">Aún no registras trabajadores ficticios. Puedes comenzar desde «Mi personal».</p>}
          </div>
        </section>


        {!prueba ? (
          <section id="activar-demo" className="rounded-2xl border border-indigo-200 bg-surface p-6 shadow-sm">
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

        

        <div className="text-sm font-semibold text-brand">
          <a href="/ayuda" className="underline">¿Qué significan ONP, AFP, EsSalud y los demás términos?</a>
        </div>

        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
          <h2 className="font-bold text-amber-950">Importante sobre los cálculos</h2>
          <p className="mt-2 text-sm leading-relaxed text-amber-900">
            El sistema todavía está en desarrollo. Los resultados son ejemplos de aprendizaje,
            no montos autorizados para pagar trabajadores, declarar impuestos o emitir boletas oficiales.
          </p>
        </section>

        <details id="herramientas-avanzadas" className="rounded-2xl border border-slate-200 bg-surface shadow-sm">
          <summary className="cursor-pointer rounded-2xl p-5 font-semibold hover:bg-slate-50">
            Herramientas avanzadas y configuración
            <span className="ml-2 text-sm font-normal text-slate-500">Opcional</span>
          </summary>
          <div className="space-y-6 border-t border-slate-100 p-5">
            <div>
              <h3 className="font-bold">Calculadoras y controles</h3>
              <nav aria-label="Herramientas avanzadas" className="mt-3 grid gap-3 sm:grid-cols-2">
                <a href="/demo/resumen-pensiones" className="rounded-lg border p-3 text-brand hover:bg-slate-50">Resumen ONP y AFP</a>
                <a href="/demo/planillas" className="rounded-lg border p-3 text-brand hover:bg-slate-50">Historial y simulación de planillas</a>
                <a href="/demo/motor-laboral" className="rounded-lg border p-3 text-brand hover:bg-slate-50">Laboratorio de cálculos laborales</a>
                <a href="/demo/control-calidad" className="rounded-lg border p-3 text-brand hover:bg-slate-50">Control de calidad mensual</a>
                <a href="/demo/conceptos-laborales" className="rounded-lg border p-3 text-brand hover:bg-slate-50">Reglas laborales en revisión</a>
                <a href="/demo/revision-incidencias" className="rounded-lg border p-3 text-brand hover:bg-slate-50">Revisión de incidencias</a>
                <a href="/demo/jornadas" className="rounded-lg border p-3 text-brand hover:bg-slate-50">Configuración de horarios</a>
              </nav>
            </div>
            <div className="border-t pt-4">
              <h3 id="datos-cuenta" className="font-bold">Datos de tu cuenta</h3>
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
              {totalEmpresas>1 && (
                <p className="mt-3 text-sm text-brand">
                  Esta cuenta pertenece a {totalEmpresas} empresas. Aquí se muestra una de referencia; no cambia los datos de la demostración.
                  <Link href="/empresas" className="ml-1 font-bold underline">Ver todas y sus roles</Link>.
                </p>
              )}
              {totalEmpresas===1 && (
                <Link href="/empresas" className="mt-3 inline-block text-sm font-semibold text-brand underline">
                  Consultar mi empresa y permisos →
                </Link>
              )}
              {!asignacion && <p className="mt-3 text-sm text-amber-900">
                Todavía no tienes una empresa asignada. Puedes usar la demostración.
              </p>}
              {asignacion && !empresaVerificada && <p className="mt-3 text-sm text-amber-900">
                Tu empresa todavía requiere validación para operar con datos reales.
              </p>}
            </div>
            {esAdministrador === true && (
              <a href="/admin/parametros"
                className="inline-block rounded-lg border border-indigo-300 px-4 py-3 font-semibold text-brand">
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
        <main className="min-h-screen bg-canvas p-8">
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
