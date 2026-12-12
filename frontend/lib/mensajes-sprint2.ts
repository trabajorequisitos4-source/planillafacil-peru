// Sprint 2 · Traduce los errores de la base de datos a mensajes conocidos.
// La página solo muestra textos de esta lista (no el texto que venga en la URL).

const MENSAJES = {
  ruc_invalido: "El RUC no es válido. Revisa los 11 dígitos.",
  ruc_duplicado: "Ese RUC ya está registrado en PlanillaFácil.",
  razon_social: "La razón social debe tener entre 3 y 200 caracteres.",
  remype: "Las micro y pequeñas empresas necesitan su fecha de inscripción en el REMYPE; el régimen general no la lleva.",
  limite_empresas: "Llegaste al límite de 3 empresas nuevas por día.",
  solo_dueno: "Solo el dueño de la empresa puede hacerlo.",
  confirmar_ruc: "Para eliminar, escribe exactamente el RUC de la empresa.",
  tiene_colaboradores: "Primero retira a los colaboradores de la empresa.",
  tiene_trabajadores: "La empresa tiene trabajadores registrados; no se puede eliminar.",
  info_asociada: "La empresa tiene información asociada y no se puede eliminar.",
  documento_duplicado: "Ese documento ya está registrado en esta empresa.",
  documento_formato: "Revisa el documento: el DNI tiene 8 dígitos; el CE o pasaporte, de 6 a 12 letras o números.",
  sueldo_rmv: "El sueldo no puede ser menor a la remuneración mínima vital (RMV) vigente.",
  sin_rmv: "No hay una RMV registrada para esa fecha. Pide al administrador normativo que la registre.",
  afp_incompleta: "Si elige AFP, indica la AFP y el tipo de comisión.",
  cargo: "Indica el cargo del trabajador.",
  fecha_ingreso: "La fecha de ingreso no es válida.",
  fecha_cambio: "La fecha del cambio debe ser posterior a la de las condiciones vigentes.",
  fecha_cese: "La fecha de cese no es válida.",
  trabajador_baja: "El trabajador ya está de baja.",
  motivo_cese: "Elige el motivo del cese.",
  solo_rrhh: "Solo el dueño o RR. HH. pueden registrar o modificar trabajadores.",
  solo_normativo: "Solo el administrador normativo gestiona los parámetros legales.",
  parametro_codigo: "El código debe estar en mayúsculas, por ejemplo RMV o UIT.",
  parametro_fechas: "La fecha de fin debe ser posterior a la de inicio.",
  parametro_valor: "Revisa el valor: no puede ser negativo y las tasas se escriben como fracción (9 % = 0.09).",
  parametro_fuente: "Indica el enlace https de la norma que lo sustenta.",
  parametro_descripcion: "Describe la norma (entre 5 y 300 caracteres).",
  parametro_superpuesto: "Las fechas se superponen con otro valor del mismo parámetro; ajusta primero la vigencia anterior.",
  parametro_vigente: "El parámetro ya está vigente: su valor no se cambia. Registra un nuevo valor desde otra fecha.",
  parametro_fin_pasado: "La fecha de fin de un parámetro vigente no puede quedar en el pasado.",
  parametro_eliminar_vigente: "Solo se eliminan parámetros que todavía no entran en vigencia.",
  parametro_motivo: "Explica por qué se elimina (al menos 5 caracteres).",
  datos: "Revisa los datos del formulario.",
  error: "No se pudo completar la operación. Inténtalo de nuevo.",
} as const;

export type ClaveMensaje = keyof typeof MENSAJES;

const PATRONES: [RegExp, ClaveMensaje][] = [
  [/RUC no es válido/, "ruc_invalido"], [/RUC ya está registrado/, "ruc_duplicado"], [/razón social/, "razon_social"],
  [/REMYPE/, "remype"], [/Límite de 3 empresas/, "limite_empresas"], [/Solo el dueño puede/, "solo_dueno"],
  [/Escriba el RUC/, "confirmar_ruc"], [/retire a los colaboradores/, "tiene_colaboradores"],
  [/tiene trabajadores registrados/, "tiene_trabajadores"], [/información asociada/, "info_asociada"],
  [/documento ya está registrado/, "documento_duplicado"], [/Revise el documento/, "documento_formato"],
  [/menor a la RMV/, "sueldo_rmv"], [/No hay una RMV/, "sin_rmv"], [/AFP y el tipo de comisión/, "afp_incompleta"],
  [/Indique el cargo/, "cargo"], [/Fecha de ingreso/, "fecha_ingreso"], [/fecha del cambio/, "fecha_cambio"],
  [/fecha de cese/, "fecha_cese"], [/ya está de baja|está de baja/, "trabajador_baja"], [/Motivo de cese/, "motivo_cese"],
  [/dueño o RR\. HH\./, "solo_rrhh"], [/administrador normativo/, "solo_normativo"], [/Código no válido/, "parametro_codigo"],
  [/fecha de fin debe ser posterior/, "parametro_fechas"], [/negativo|fracción/, "parametro_valor"],
  [/enlace https/, "parametro_fuente"], [/Describa la norma/, "parametro_descripcion"], [/se superponen/, "parametro_superpuesto"],
  [/ya está vigente/, "parametro_vigente"], [/no puede quedar en el pasado/, "parametro_fin_pasado"],
  [/todavía no entran en vigencia/, "parametro_eliminar_vigente"], [/por qué se elimina/, "parametro_motivo"],
];

export function claveDeError(mensaje?: string | null): ClaveMensaje {
  if (!mensaje) return "error";
  for (const [patron, clave] of PATRONES) if (patron.test(mensaje)) return clave;
  return "error";
}

export function textoDeMensaje(clave?: string | null): string | null {
  if (!clave) return null;
  return (MENSAJES as Record<string, string>)[clave] ?? null;
}

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const FECHA = /^\d{4}-\d{2}-\d{2}$/;

export const soles = (n: number | string) =>
  `S/ ${Number(n).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const fechaPe = (f?: string | null) => (f ? f.split("-").reverse().join("/") : "—");
