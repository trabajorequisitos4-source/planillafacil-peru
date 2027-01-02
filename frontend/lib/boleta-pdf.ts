// PDF de una página para la boleta, sin dependencias. Helvetica con codificación WinAnsi (cubre tildes y ñ).
export type ContenidoBoleta = {
  empresa: string; ruc: string; periodo: string; trabajador: string; documento: string; cargo: string; regimen: string;
  fecha_ingreso: string; pension: string; dias: number; ingresos: number; descuentos: number; neto: number;
  aportes_empleador: number; nota: string; lineas: { codigo: string; concepto: string; tipo: string; monto: number }[];
};

export const importe = (n: number) => `S/ ${Number(n).toFixed(2)}`;

const literal = (t: string) =>
  t.replace(/[^\x20-\x7e\xa0-\xff]/g, "?").replace(/[\\()]/g, "\\$&");

export function pdfBoleta(c: ContenidoBoleta, huella: string): Uint8Array<ArrayBuffer> {
  const ops: string[] = [];
  let y = 800;
  const texto = (t: string, x: number, tam = 10, negrita = false) =>
    ops.push(`BT /${negrita ? "F2" : "F1"} ${tam} Tf ${x} ${y} Td (${literal(t)}) Tj ET`);
  const salto = (n = 15) => { y -= n; };
  const raya = () => { ops.push(`50 ${y} m 545 ${y} l S`); salto(16); };

  texto("BOLETA DE PAGO", 50, 16, true); texto(c.periodo.slice(0, 7), 470, 12, true); salto(22);
  texto(c.empresa, 50, 11, true); salto(); texto(`RUC ${c.ruc}`, 50); salto(8); raya();
  for (const [k, v] of [["Trabajador", c.trabajador], ["Documento", c.documento], ["Cargo", c.cargo || "-"],
    ["Régimen", c.regimen], ["Ingreso", c.fecha_ingreso], ["Pensión", c.pension], ["Días computados", String(c.dias)]]) {
    texto(k, 50, 10, true); texto(v, 170); salto();
  }
  raya();
  for (const [titulo, tipos] of [["Ingresos", ["INGRESO"]], ["Descuentos y aportes del trabajador", ["APORTE_TRAB", "DESCUENTO"]], ["Aportes del empleador", ["APORTE_EMP"]]] as const) {
    texto(titulo, 50, 11, true); salto();
    for (const l of c.lineas.filter(l => (tipos as readonly string[]).includes(l.tipo))) {
      texto(l.codigo, 50); texto(l.concepto, 100); texto(importe(l.monto), 470); salto();
    }
    salto(6);
  }
  raya();
  texto("Total ingresos", 50); texto(importe(c.ingresos), 470); salto();
  texto("Total descuentos", 50); texto(importe(c.descuentos), 470); salto(18);
  texto("NETO A PAGAR", 50, 13, true); texto(importe(c.neto), 450, 13, true); salto(24);
  if (c.nota) { texto(`Rectificación: ${c.nota}`.slice(0, 95), 50); salto(20); }
  texto("Huella SHA-256 del contenido (no es una firma digital con certificado):", 50, 8); salto(11);
  texto(huella, 50, 8);

  return armarPdf([ops]);
}

// Arma el archivo PDF a partir de las instrucciones de dibujo de cada página.
export function armarPdf(paginas: string[][]): Uint8Array<ArrayBuffer> {
  const objetos = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Kids [${paginas.map((_, i) => `${5 + i * 2} 0 R`).join(" ")}] /Count ${paginas.length} >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
    ...paginas.flatMap((ops, i) => {
      const flujo = ops.join("\n");
      return [
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + i * 2} 0 R >>`,
        `<< /Length ${flujo.length} >>\nstream\n${flujo}\nendstream`,
      ];
    }),
  ];
  let pdf = "%PDF-1.4\n";
  const posiciones = objetos.map((o, i) => { const p = pdf.length; pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; return p; });
  const xref = pdf.length;
  pdf += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n${posiciones.map(p => `${String(p).padStart(10, "0")} 00000 n \n`).join("")}`;
  pdf += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  // Cada carácter es un byte (latin1), así las posiciones de xref coinciden.
  return Uint8Array.from(pdf, ch => ch.charCodeAt(0));
}

export const textoPdf = (t: string, x: number, y: number, tam = 10, negrita = false) =>
  `BT /${negrita ? "F2" : "F1"} ${tam} Tf ${x} ${y} Td (${literal(t)}) Tj ET`;
