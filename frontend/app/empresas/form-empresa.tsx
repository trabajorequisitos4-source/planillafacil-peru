import { REGIMEN_EMPRESA, campo, etiqueta } from "./ui";

// Campos comunes de registrar y editar empresa (HU013 y HU015).
export default function CamposEmpresa({ razon = "", regimen = "MICRO", fecha = "" }: { razon?: string; regimen?: string; fecha?: string }) {
  return (
    <>
      <label className={etiqueta}>Razón social
        <input name="razon_social" required minLength={3} maxLength={200} defaultValue={razon} placeholder="BODEGA SAN JUAN E.I.R.L." className={campo} />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={etiqueta}>Régimen de la empresa
          <select name="regimen" defaultValue={regimen} className={campo}>
            {Object.entries(REGIMEN_EMPRESA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className={etiqueta}>Inscripción en el REMYPE
          <input type="date" name="fecha_remype" defaultValue={fecha} className={campo} />
          <span className="mt-1 block text-xs font-normal text-slate-500">Solo micro o pequeña empresa. Déjalo vacío en el régimen general.</span>
        </label>
      </div>
    </>
  );
}
