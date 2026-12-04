import { AFPS, campo, etiqueta } from "../../ui";

// Cargo, sueldo y sistema de pensión (HU017 y HU019).
export default function CamposCondiciones({ cargo = "", sueldo = "", sistema = "ONP", afp = "", comision = "", rmv }: {
  cargo?: string; sueldo?: string; sistema?: string; afp?: string; comision?: string; rmv?: number | null;
}) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={etiqueta}>Cargo
          <input name="cargo" required minLength={2} maxLength={100} defaultValue={cargo} placeholder="Cajero(a), almacenero(a)…" className={campo} />
        </label>
        <label className={etiqueta}>Sueldo mensual (S/)
          <input name="sueldo" required type="number" min={rmv ?? 0} step="0.01" defaultValue={sueldo} className={campo} />
          {rmv ? <span className="mt-1 block text-xs font-normal text-slate-500">No puede ser menor a la RMV vigente: S/ {rmv.toLocaleString("es-PE", { minimumFractionDigits: 2 })}</span> : null}
        </label>
      </div>
      <fieldset className="grid gap-4 sm:grid-cols-3">
        <legend className="sr-only">Sistema de pensión</legend>
        <label className={etiqueta}>Sistema de pensión
          <select name="sistema_pension" defaultValue={sistema} className={campo}>
            <option value="ONP">ONP</option>
            <option value="AFP">AFP</option>
          </select>
        </label>
        <label className={etiqueta}>AFP
          <select name="codigo_afp" defaultValue={afp} className={campo}>
            <option value="">— solo si es AFP —</option>
            {AFPS.map(a => <option key={a} value={a}>{a}</option>)}
          </select>
        </label>
        <label className={etiqueta}>Tipo de comisión
          <select name="tipo_comision" defaultValue={comision} className={campo}>
            <option value="">— solo si es AFP —</option>
            <option value="FLUJO">Sobre el sueldo (flujo)</option>
            <option value="MIXTA">Mixta</option>
          </select>
        </label>
      </fieldset>
    </>
  );
}
