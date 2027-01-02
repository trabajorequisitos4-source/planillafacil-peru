"use client";

import { botonPrimario } from "../../../empresas/ui";

export const Imprimir = () => <button type="button" onClick={() => window.print()} className={botonPrimario}>Imprimir o guardar como PDF</button>;
