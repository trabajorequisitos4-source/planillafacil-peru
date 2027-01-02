"use client";
import { useState } from "react";
import { TIPOS_NOVEDAD } from "../../../../lib/mensajes-sprint3";
import { campo, etiqueta } from "../../ui";

// La unidad del formulario cambia según el tipo elegido.
export default function CamposNovedad() {
  const [tipo, setTipo] = useState("FALTA");
  const unidad = TIPOS_NOVEDAD[tipo].unidad;
  return (
    <>
      <label className={etiqueta}>Tipo
        <select name="tipo" value={tipo} onChange={e => setTipo(e.target.value)} className={campo}>
          {Object.entries(TIPOS_NOVEDAD).map(([k, v]) => <option key={k} value={k}>{v.nombre}</option>)}
        </select>
      </label>
      <label className={etiqueta}>{unidad === "soles" ? "Importe (S/)" : `Cantidad (${unidad})`}
        <input key={unidad} name={unidad === "soles" ? "monto" : "cantidad"} type="number" min="0.01" step="0.01" required className={campo} />
      </label>
    </>
  );
}
