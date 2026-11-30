import Link from "next/link";

const terminos=[
 {titulo:"Sueldo bruto",explicacion:"Es la remuneración antes de descontar los aportes y retenciones que correspondan."},
 {titulo:"Descuento ONP o AFP",explicacion:"Es la parte de la remuneración destinada al sistema de pensiones elegido por el trabajador. Las tasas y conceptos afectos deben estar correctamente registrados."},
 {titulo:"Sueldo neto",explicacion:"Es lo que corresponde pagar tras aplicar todos los descuentos legales y autorizados. El resultado «después de pensiones» de esta demo todavía no es un neto definitivo."},
 {titulo:"EsSalud",explicacion:"Es un aporte que generalmente corresponde al empleador, no una deducción del sueldo del trabajador."},
 {titulo:"Quinta categoría",explicacion:"Es el impuesto a la renta del trabajo dependiente, cuya retención mensual depende de ingresos anuales proyectados y retenciones anteriores."},
 {titulo:"CTS",explicacion:"Compensación por Tiempo de Servicios. Su cálculo depende del régimen, tiempo computable y remuneración aplicable."},
 {titulo:"Gratificaciones",explicacion:"Beneficios que pueden corresponder en julio y diciembre según el régimen y las condiciones del trabajador."},
 {titulo:"Vacaciones",explicacion:"Descanso remunerado cuyo récord, goce y eventual pago requieren revisar el historial laboral."},
 {titulo:"Asistencia e incidencia",explicacion:"Una incidencia es un registro de un día de trabajo, tardanza, permiso u otro evento. La falta de registro no es automáticamente una inasistencia."},
 {titulo:"Simulación",explicacion:"Un resultado calculado para practicar. No autoriza pagar una nómina real ni presentar declaraciones a SUNAT."},
];
export default function AyudaPage(){
 return <main className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900">
  <div className="mx-auto max-w-4xl space-y-7">
   <Link href="/dashboard" className="text-sm font-semibold text-blue-700 underline">
    Volver al inicio
   </Link>
   <header>
    <p className="text-sm font-bold text-blue-700">AYUDA PARA EMPEZAR</p>
    <h1 className="mt-2 text-3xl font-bold">PlanillaFácil explicado sin tecnicismos</h1>
    <p className="mt-3 text-slate-600">
     No necesitas ser contador para entender por dónde empezar.
     Cada término tiene una explicación breve.
    </p>
   </header>
   <section className="rounded-2xl bg-white p-6 shadow-sm">
    <h2 className="text-xl font-bold">¿Cómo comienzo?</h2>
    <ol className="mt-4 list-inside list-decimal space-y-3 text-slate-700">
     <li>Comprueba que tus trabajadores estén registrados.</li>
     <li>Registra los eventos de asistencia que correspondan.</li>
     <li>Revisa qué información laboral todavía falta acreditar.</li>
     <li>Consulta la simulación, sin utilizarla todavía para pagar sueldos.</li>
    </ol>
    <Link href="/demo/preparar-planilla"
     className="mt-5 inline-block rounded-xl bg-blue-700 px-5 py-3 font-bold text-white">
     Seguir una guía paso a paso
    </Link>
   </section>
   <section className="space-y-3">
    <h2 className="text-xl font-bold">Palabras que aparecen en el sistema</h2>
    {terminos.map(t=><details key={t.titulo} className="rounded-xl border bg-white">
     <summary className="cursor-pointer p-4 font-semibold hover:bg-slate-50">
      ¿Qué significa {t.titulo}?
     </summary>
     <p className="border-t border-slate-100 p-4 text-sm leading-relaxed text-slate-700">
      {t.explicacion}
     </p>
    </details>)}
   </section>
   <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
    El sistema está en desarrollo. Para emitir planillas reales se deben completar
    y verificar todas las reglas laborales, bases de cálculo y documentos aplicables.
   </p>
  </div>
 </main>;
}
