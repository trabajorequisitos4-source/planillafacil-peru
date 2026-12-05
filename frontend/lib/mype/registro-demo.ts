// Límite operativo del demo, no una regla legal de antigüedad.
export const FECHA_MIN_DEMO="1950-01-01";
export function hoyLima(){return new Intl.DateTimeFormat("sv-SE",{timeZone:"America/Lima",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());}
export function limpiarTexto(s:string){return s.trim().replace(/\s+/g," ");}
export function fechaIngresoValida(s:string,hoy=hoyLima()){return /^\d{4}-\d{2}-\d{2}$/.test(s)&&s>=FECHA_MIN_DEMO&&s<=hoy&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;}
export function sueldoDemoValido(s:string){return /^\d{1,7}(\.\d{1,2})?$/.test(s)&&Number(s)>0&&Number(s)<=1000000;}
export function claveDemo(t:{nombres:string;apellidos:string;cargo:string;sueldo:number|string;fecha_ingreso:string}){return JSON.stringify([limpiarTexto(t.nombres).toLowerCase(),limpiarTexto(t.apellidos).toLowerCase(),limpiarTexto(t.cargo).toLowerCase(),Math.round(Number(t.sueldo)*100),t.fecha_ingreso]);}
