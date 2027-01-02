"use client";

import { useState } from "react";

// Permite detener todo el movimiento de la página.
export default function PausaAnimaciones() {
  const [quieto, setQuieto] = useState(false);
  function cambiar() {
    document.documentElement.toggleAttribute("data-quieto", !quieto);
    setQuieto(!quieto);
  }
  return (
    <button type="button" onClick={cambiar} aria-pressed={quieto} className="rounded-full border border-white/50 px-4 py-2 text-xs font-bold text-white hover:bg-white/10">
      {quieto ? "▶ Activar animaciones" : "Ⅱ Pausar animaciones"}
    </button>
  );
}
