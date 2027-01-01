"use client";

import { useActionState } from "react";
import { compartirBoleta, type Enlace } from "../../../boletas-actions";
import { botonPrimario, botonSecundario, campo } from "../../../ui";

export function Compartir({ empresa, boleta, celular, correo, periodo }: { empresa: string; boleta: string; celular: string; correo: string; periodo: string }) {
  const [enlace, accion, enviando] = useActionState<Enlace, FormData>(compartirBoleta, {});
  const mensaje = `Tu boleta de pago de ${periodo}: ${enlace.url}\nPara abrirla escribe tu número de documento.`;
  const destino = enlace.canal === "WHATSAPP"
    ? `https://wa.me/${celular ? `51${celular}` : ""}?text=${encodeURIComponent(mensaje)}`
    : `mailto:${encodeURIComponent(correo)}?subject=${encodeURIComponent(`Boleta de pago ${periodo}`)}&body=${encodeURIComponent(mensaje)}`;
  return (
    <form action={accion} className="space-y-3 rounded-2xl border border-line bg-surface p-5 text-sm">
      <input type="hidden" name="empresa" value={empresa} /><input type="hidden" name="boleta" value={boleta} />
      <p className="font-bold">Compartir con el trabajador</p>
      <p className="text-muted">Crea un enlace privado de 30 días. Al crear otro, el anterior deja de funcionar.</p>
      <div className="flex flex-wrap gap-3">
        <button name="canal" value="WHATSAPP" disabled={enviando} className={botonPrimario}>Enlace para WhatsApp</button>
        <button name="canal" value="EMAIL" disabled={enviando} className={botonSecundario}>Enlace para correo</button>
      </div>
      {enlace.error && <p role="alert" className="text-red-700">{enlace.error}</p>}
      {enlace.url && (
        <div className="space-y-2" role="status">
          <input readOnly value={enlace.url} aria-label="Enlace de la boleta" className={campo} onFocus={e => e.target.select()} />
          <a href={destino} target="_blank" rel="noreferrer" className="font-bold text-brand underline">
            {enlace.canal === "WHATSAPP" ? "Abrir WhatsApp con el mensaje" : "Abrir el correo con el mensaje"}
          </a>
        </div>
      )}
    </form>
  );
}
