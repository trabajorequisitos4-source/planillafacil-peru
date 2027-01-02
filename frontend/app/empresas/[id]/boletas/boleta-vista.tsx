import { importe, type ContenidoBoleta } from "../../../../lib/boleta-pdf";

export function BoletaVista({ c, huella }: { c: ContenidoBoleta; huella: string }) {
  return (
    <article className="space-y-3 rounded-2xl border border-line bg-surface p-5 text-sm">
      <header><p className="text-base font-bold">{c.empresa}</p><p className="text-muted">RUC {c.ruc} · Boleta de {c.periodo.slice(0, 7)}</p></header>
      <p><strong>{c.trabajador}</strong> · {c.documento} · {c.pension} · {c.dias} días</p>
      <table className="w-full">
        <tbody>
          {c.lineas.map(l => (
            <tr key={l.codigo} className="border-t border-line">
              <td className="py-1">{l.concepto}{l.tipo === "APORTE_EMP" && " (lo paga el empleador)"}</td>
              <td className="py-1 text-right">{l.tipo === "APORTE_TRAB" || l.tipo === "DESCUENTO" ? "− " : ""}{importe(l.monto)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="flex justify-between border-t border-line pt-2 text-lg font-extrabold"><span>Neto a pagar</span><span>{importe(c.neto)}</span></p>
      {c.nota && <p>Rectificación: {c.nota}</p>}
      <p className="break-all text-xs text-muted">Huella SHA-256 (no es una firma digital con certificado): {huella}</p>
    </article>
  );
}
