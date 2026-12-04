import Link from "next/link";
import { textoDeMensaje } from "../../lib/mensajes-sprint2";

// Piezas visuales compartidas por las pantallas del Sprint 2.
export const campo = "mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#4a55db] focus:ring-2 focus:ring-[#4a55db]/15";
export const etiqueta = "block text-sm font-semibold text-slate-800";
export const botonPrimario = "rounded-xl bg-[#4a55db] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#3944bb]";
export const botonSecundario = "rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50";

const EXITO: Record<string, string> = {
  registrada: "Empresa registrada. Ahora eres su dueño y puedes registrar a sus trabajadores.",
  modificada: "Datos de la empresa actualizados. El cambio quedó en la auditoría.",
  eliminada: "Empresa eliminada. El registro quedó en la auditoría.",
  registrado: "Trabajador registrado.",
  modificado: "Condiciones actualizadas desde la fecha indicada. Las anteriores se conservan en el historial.",
  baja: "Trabajador dado de baja. Su historial se conserva.",
  parametro_registrado: "Parámetro registrado.",
  parametro_modificado: "Parámetro actualizado. El cambio quedó en la auditoría.",
  parametro_eliminado: "Parámetro eliminado. El registro quedó en la auditoría.",
};

export function Avisos({ estado, error }: { estado?: string; error?: string }) {
  const ok = estado ? EXITO[estado] : null;
  const mal = textoDeMensaje(error);
  return (
    <>
      {ok && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">{ok}</p>}
      {mal && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{mal}</p>}
    </>
  );
}

export function Migas({ items }: { items: { href: string; label: string }[] }) {
  return (
    <nav className="flex flex-wrap gap-x-5 gap-y-1 text-sm font-semibold text-[#4a55db]">
      {items.map(i => <Link key={i.href} href={i.href}>{i.label}</Link>)}
    </nav>
  );
}

export function Encabezado({ grupo, titulo, texto }: { grupo: string; titulo: string; texto?: string }) {
  return (
    <header>
      <p className="text-xs font-bold uppercase tracking-wider text-[#4a55db]">{grupo}</p>
      <h1 className="mt-2 text-3xl font-extrabold">{titulo}</h1>
      {texto && <p className="mt-2 text-sm text-slate-600">{texto}</p>}
    </header>
  );
}

export const REGIMEN_EMPRESA: Record<string, string> = { MICRO: "Microempresa (REMYPE)", PEQUENA: "Pequeña empresa (REMYPE)", GENERAL: "Régimen general" };
export const REGIMEN_TRABAJADOR: Record<string, string> = { MICRO_REMYPE: "Micro (REMYPE)", PEQUENA_REMYPE: "Pequeña (REMYPE)", GENERAL_728: "General (D. Leg. 728)" };
export const AFPS = ["HABITAT", "INTEGRA", "PRIMA", "PROFUTURO"];
export const MOTIVOS_CESE: Record<string, string> = { RENUNCIA: "Renuncia", TERMINO_CONTRATO: "Término de contrato", DESPIDO: "Despido", MUTUO_DISENSO: "Mutuo disenso", OTRO: "Otro" };
