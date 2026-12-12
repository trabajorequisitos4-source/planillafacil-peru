import Link from "next/link";
import Laboratorio from "./laboratorio";
import Beneficios from "../empresas/[id]/planillas/beneficios";
import Liquidacion from "../empresas/[id]/planillas/liquidacion";

export const metadata={title:"Laboratorio contable | PlanillaFácil Perú",robots:{index:false,follow:false}};
export default function Page(){
 return <main className="min-h-screen bg-slate-100 text-slate-900 px-4 py-8"><div className="mx-auto max-w-6xl space-y-5">
 <Link href="/" className="text-indigo-700 font-semibold">← PlanillaFácil Perú</Link>
 <header className="rounded-2xl bg-white p-6 shadow-sm"><p className="text-xs uppercase tracking-widest text-indigo-700 font-bold">Mesa de revisión profesional</p><h1 className="mt-2 text-3xl font-bold">Laboratorio contable</h1><p className="mt-2 text-slate-600">Prueba escenarios anónimos de nómina mensual, beneficios y liquidación. Contrasta importes, descarga resultados y registra observaciones fuera del sistema.</p></header>
 <p role="note" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"><strong>Solo revisión:</strong> no introduzcas DNI, RUC, nombres ni otros identificadores reales. Los cálculos se ejecutan en el navegador, no se guardan en la base de datos y se pierden al recargar. Las tasas son referencias editables, no aprobaciones legales. No se efectúan pagos ni se generan documentos oficiales.</p>
 <Laboratorio/>
 <Beneficios/><Liquidacion/>
 <section className="rounded-2xl bg-white p-5 space-y-2 text-sm"><h2 className="font-bold text-xl">Fuentes para el contador</h2><p><a href="https://busquedas.elperuano.pe/dispositivo/EX/2559163-1" className="underline text-indigo-700" target="_blank" rel="noreferrer">RMV: DS 015-2026-TR</a> · <a href="https://www.gob.pe/institucion/mef/noticias/1314665-mef-establece-en-s-5500-el-valor-de-la-uit-para-el-ano-2026" className="underline text-indigo-700" target="_blank" rel="noreferrer">UIT 2026</a> · <a href="https://personas.sunat.gob.pe/trabajador-dependiente/como-me-deben-hacer-retencion-impuesto" className="underline text-indigo-700" target="_blank" rel="noreferrer">Quinta SUNAT</a> · <a href="https://www.gob.pe/institucion/sunafil/noticias/1159072-trabajas-en-una-mype-conoce-" className="underline text-indigo-700" target="_blank" rel="noreferrer">Beneficios MYPE</a> · <a href="https://www.mef.gob.pe/es/consejo-normativo-de-contabilidad/pcge" className="underline text-indigo-700" target="_blank" rel="noreferrer">PCGE</a></p><p>Fuera del alcance de nómina mensual: ingresos/cese parcial, ausencias completas, licencias/subsidios, EPS, pagos extraordinarios simultáneos, regímenes especiales. Las bases computables de beneficios y saldos deben revisarse por separado; la liquidación no calcula automáticamente indemnizaciones ni retenciones de cese.</p></section>
 </div></main>;
}
