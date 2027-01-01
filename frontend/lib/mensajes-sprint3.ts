// Sprint 3 · Tipos de novedad, meses y mensajes de error del módulo de planillas.
import { claveDeError as claveSprint2, textoDeMensaje as textoSprint2 } from "./mensajes-sprint2";

export const TIPOS_NOVEDAD: Record<string, { nombre: string; unidad: "días" | "horas" | "minutos" | "soles" }> = {
  FALTA: { nombre: "Falta injustificada", unidad: "días" },
  TARDANZA: { nombre: "Tardanza", unidad: "minutos" },
  HORA_EXTRA_25: { nombre: "Horas extra al 25 %", unidad: "horas" },
  HORA_EXTRA_35: { nombre: "Horas extra al 35 %", unidad: "horas" },
  LICENCIA_CON_GOCE: { nombre: "Licencia con goce", unidad: "días" },
  LICENCIA_SIN_GOCE: { nombre: "Licencia sin goce", unidad: "días" },
  DESCANSO_MEDICO: { nombre: "Descanso médico", unidad: "días" },
  BONO: { nombre: "Bono", unidad: "soles" },
  DESCUENTO: { nombre: "Descuento", unidad: "soles" },
  INGRESO_ANTERIOR: { nombre: "Ingreso anterior al sistema (quinta)", unidad: "soles" },
  RETENCION_ANTERIOR: { nombre: "Retención anterior de quinta", unidad: "soles" },
};

const MENSAJES: Record<string, string> = {
  dias_superados: "Los días de ausencia superan los días que el trabajador laboró en el mes.",
  no_laboro: "Ese trabajador no laboró en el mes elegido.",
  descanso_tope: "El descanso médico pagado por el empleador llega a 20 días al año; el resto lo subsidia EsSalud.",
  cantidad: "La cantidad o el importe no es válido.",
  mes: "Elige un mes válido.",
  mes_aprobado: "La planilla de ese mes está aprobada y sus novedades no se pueden cambiar.",
  rol_novedad: "Solo el dueño o RR. HH. registran novedades.",
  rol_calculo: "Solo el dueño o el contador calculan la planilla.",
  rol_aprobar: "Solo el dueño puede eliminar o aprobar la planilla.",
  mfa: "Confirma tu segundo factor de autenticación.",
  existe: "La planilla de ese mes ya existe. Ábrela para recalcularla.",
  aprobada: "La planilla está aprobada y no se puede modificar.",
  desactualizada: "Hay cambios posteriores al cálculo: recalcula antes de aprobar.",
  tasas: "Faltan tasas de pensión aprobadas para ese mes. Pide al administrador normativo que las apruebe.",
  parametros: "Falta registrar un parámetro legal (RMV, UIT u otro) para ese mes.",
  sin_trabajadores: "No hay trabajadores que laboraran en ese mes.",
  descuentos: "Los descuentos de un trabajador superan sus ingresos. Revisa sus novedades.",
  sin_condiciones: "Un trabajador no tiene condiciones laborales registradas para ese mes.",
  novedad_eliminada: "La novedad ya fue eliminada.",
  rol_beneficio: "Tu rol no permite calcular ni cambiar este beneficio.",
  rol_vacaciones: "Solo el dueño o RR. HH. registran vacaciones.",
  periodo: "Elige un periodo que ya haya empezado.",
  sin_derecho: "No hay trabajadores con derecho pendiente de calcular en ese periodo.",
  pagado: "Ese beneficio ya está pagado y no se puede modificar.",
  beneficio_eliminado: "Ese beneficio ya fue eliminado.",
  dias_beneficio: "Los días computables van de 1 a 180.",
  fecha_pago: "Elige una fecha de pago válida, no futura.",
  vac_empezadas: "Esas vacaciones ya empezaron y no se pueden cambiar.",
  vac_dias: "La cantidad de días no es válida para su régimen.",
  vac_fechas: "Las fechas están fuera del tiempo de trabajo.",
  vac_cruce: "Ya tiene vacaciones en esas fechas.",
  vac_saldo: "El saldo no alcanza. Marca «adelanto» si lo acordaron por escrito.",
  rol_boletas: "Tu rol no permite emitir ni cambiar boletas o archivos.",
  sin_aprobar: "Primero aprueba la planilla.",
  emitidas: "Todas las boletas de esa planilla ya están emitidas.",
  anulada: "La boleta está anulada.",
  motivo: "Escribe el motivo (mínimo 5 letras).",
  datos_pago_invalidos: "Revisa la cuenta, el CUSPP, el celular (9 dígitos) o el correo.",
  sin_datos: "No hay datos para ese archivo.",
  archivo_eliminado_ya: "Ese archivo ya fue eliminado.",
  rol_alerta: "Solo el dueño o el contador configuran alertas.",
  alerta_datos: "Completa la obligación, una fecha válida, el canal y entre 0 y 30 días de aviso.",
  alerta_existe: "Esa alerta ya existe.",
  alerta_cerrada: "Esa alerta ya no se puede cambiar.",
  contacto_invalido: "El celular tiene 9 dígitos y empieza en 9.",
  sin_cese: "Primero registra el cese del trabajador.",
  liquidado: "Ese trabajador ya tiene una liquidación.",
};

const PATRONES: [RegExp, string][] = [
  [/configuran alertas/, "rol_alerta"], [/días de aviso|fecha de vencimiento válida/, "alerta_datos"], [/alerta ya existe/, "alerta_existe"],
  [/alerta pendiente|alerta ya fue/, "alerta_cerrada"], [/celular tiene/, "contacto_invalido"],
  [/emiten boletas|cambiar boletas|generan archivos|eliminan archivos|datos de pago/, "rol_boletas"], [/debe estar aprobada/, "sin_aprobar"],
  [/ya están emitidas/, "emitidas"], [/boleta está anulada/, "anulada"], [/Escriba el motivo/, "motivo"],
  [/Revise la cuenta/, "datos_pago_invalidos"], [/No hay datos para ese archivo/, "sin_datos"], [/archivo ya fue eliminado/, "archivo_eliminado_ya"],
  [/calculan los beneficios|cambiar este beneficio/, "rol_beneficio"], [/registran vacaciones/, "rol_vacaciones"],
  [/periodo válido|todavía no empieza/, "periodo"], [/derecho pendiente/, "sin_derecho"], [/ya está pagado/, "pagado"],
  [/beneficio fue eliminado/, "beneficio_eliminado"], [/días computables/, "dias_beneficio"], [/fecha de pago/, "fecha_pago"],
  [/ya empezaron/, "vac_empezadas"], [/entre 1 y/, "vac_dias"], [/fuera del tiempo/, "vac_fechas"],
  [/vacaciones en esas fechas/, "vac_cruce"], [/saldo no alcanza/, "vac_saldo"], [/registre el cese/, "sin_cese"],
  [/ya tiene una liquidación/, "liquidado"],
  [/superan los días/, "dias_superados"], [/no laboró/, "no_laboro"], [/20 días al año/, "descanso_tope"],
  [/Cantidad o importe/, "cantidad"], [/mes válido/, "mes"], [/sus novedades no se pueden/, "mes_aprobado"],
  [/registran novedades/, "rol_novedad"], [/contador calculan/, "rol_calculo"], [/eliminar o aprobar/, "rol_aprobar"],
  [/segundo factor/, "mfa"], [/ya existe/, "existe"], [/recalcule antes/, "desactualizada"], [/está aprobada/, "aprobada"],
  [/no aprobad[ao]/, "tasas"], [/Falta registrar el parámetro/, "parametros"], [/No hay trabajadores/, "sin_trabajadores"],
  [/superan sus ingresos/, "descuentos"], [/condiciones laborales en el mes/, "sin_condiciones"], [/fue eliminada/, "novedad_eliminada"],
];

export const claveDeError = (mensaje?: string | null): string =>
  PATRONES.find(([p]) => p.test(mensaje ?? ""))?.[1] ?? claveSprint2(mensaje);

export const textoDeMensaje = (clave?: string | null) =>
  clave ? MENSAJES[clave] ?? textoSprint2(clave) : null;

export const MES = /^\d{4}-(0[1-9]|1[0-2])$/;
export const mesActual = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Lima", year: "numeric", month: "2-digit" }).format(new Date());
export const nombreMes = (periodo: string) =>
  new Intl.DateTimeFormat("es-PE", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${periodo.slice(0, 7)}-01T00:00:00Z`));
