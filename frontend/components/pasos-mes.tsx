import Link from "next/link";

const PASOS = [["trabajadores", "Trabajadores"], ["novedades", "Novedades"], ["planillas", "Planillas"], ["boletas", "Boletas"], ["archivos", "Archivos"]];

// Los cinco pasos del mes. Sin empresa elegida, llevan a la lista de empresas.
export default function PasosMes({ empresa, actual }: { empresa?: string; actual?: string }) {
  return (
    <nav aria-label="Pasos del mes">
      <ol className="grid grid-cols-5">
        {PASOS.map(([ruta, texto], i) => {
          const activo = actual === ruta;
          return (
            <li key={ruta} className="entra relative" style={{ animationDelay: `${i * 0.08}s` }}>
              {i > 0 && <span aria-hidden="true" className="absolute right-1/2 top-5 h-0.5 w-full -translate-y-1/2 bg-line" />}
              <Link href={empresa ? `/empresas/${empresa}/${ruta}` : "/empresas"} aria-current={activo ? "step" : undefined} className="group relative z-10 flex flex-col items-center gap-2 rounded-xl pb-1 text-center">
                <span className={`grid size-10 place-items-center rounded-full border-2 font-bold transition group-hover:scale-110 ${activo ? "border-brand bg-brand text-white ring-4 ring-brand/30" : "border-line bg-surface text-ink group-hover:bg-brand-soft"}`}>{i + 1}</span>
                <span className={`text-[0.6875rem] font-semibold leading-tight tracking-tighter sm:text-sm sm:tracking-normal ${activo ? "text-tinta" : "text-muted"}`}>{texto}</span>
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
