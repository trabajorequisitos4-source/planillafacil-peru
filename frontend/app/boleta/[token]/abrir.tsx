"use client";

import { useActionState } from "react";
import { abrirBoleta, type Apertura } from "../../empresas/boletas-actions";
import { BoletaVista } from "../../empresas/[id]/boletas/boleta-vista";
import { botonPrimario, campo, etiqueta } from "../../empresas/ui";
import type { ContenidoBoleta } from "../../../lib/boleta-pdf";

export function Abrir({ token }: { token: string }) {
  const [boleta, accion, abriendo] = useActionState<Apertura, FormData>(abrirBoleta, {});
  if (boleta.contenido) return (<>
    <BoletaVista c={boleta.contenido as ContenidoBoleta} huella={boleta.hash!} />
    <button type="button" onClick={() => window.print()} className={botonPrimario}>Imprimir o guardar como PDF</button>
  </>);
  return (
    <form action={accion} className="space-y-3 rounded-2xl border border-line bg-surface p-5 text-sm">
      <input type="hidden" name="token" value={token} />
      <label className={etiqueta}>Tu número de documento<input name="documento" required maxLength={12} autoComplete="off" className={campo} /></label>
      <button disabled={abriendo} className={botonPrimario}>Ver mi boleta</button>
      {boleta.error && <p role="alert" className="text-red-700">{boleta.error}</p>}
    </form>
  );
}
