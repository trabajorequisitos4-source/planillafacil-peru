"use client";
import { useState } from "react";
import { registrarIncidencia } from "./actions";

type Persona={id_trabajador:string;nombres:string;apellidos:string};
const tipos=[
 {id:"ASISTENCIA",nombre:"Asistió",ayuda:"El trabajador asistió ese día."},
 {id:"TARDANZA",nombre:"Llegó tarde",ayuda:"Indica los minutos de retraso registrados."},
 {id:"PERMISO",nombre:"Pidió permiso",ayuda:"Anota la razón de forma breve."},
 {id:"DESCANSO_MEDICO",nombre:"Descanso médico",ayuda:"Registra el evento y adjunta su sustento cuando corresponda."},
 {id:"VACACIONES",nombre:"Vacaciones",ayuda:"Registro de prueba, no descuenta el saldo vacacional."},
 {id:"INASISTENCIA",nombre:"No asistió",ayuda:"Se revisa antes de determinar cualquier efecto salarial."},
];
export default function FormularioIncidencia({
 trabajadores,fechaInicial,
}:{trabajadores:Persona[];fechaInicial:string;}){
 const [tipo,setTipo]=useState("ASISTENCIA");
 const seleccionado=tipos.find(x=>x.id===tipo)!;
 return <form action={registrarIncidencia} className="mt-5 grid gap-4 sm:grid-cols-2">
  <label className="flex flex-col gap-2 text-sm font-semibold">
   ¿A quién corresponde?
   <select name="id_trabajador" required defaultValue=""
    className="rounded-xl border border-slate-300 bg-surface p-3">
    <option value="" disabled>Elige un trabajador</option>
    {trabajadores.map(p=><option key={p.id_trabajador} value={p.id_trabajador}>
     {p.nombres} {p.apellidos}
    </option>)}
   </select>
  </label>
  <label className="flex flex-col gap-2 text-sm font-semibold">
   ¿Qué día ocurrió?
   <input type="date" name="fecha" defaultValue={fechaInicial} required
    className="rounded-xl border border-slate-300 p-3"/>
  </label>
  <label className="flex flex-col gap-2 text-sm font-semibold sm:col-span-2">
   ¿Qué ocurrió?
   <select name="tipo" value={tipo} onChange={e=>setTipo(e.target.value)}
    className="rounded-xl border border-slate-300 bg-surface p-3">
    {tipos.map(x=><option key={x.id} value={x.id}>{x.nombre}</option>)}
   </select>
   <span className="font-normal text-slate-600">{seleccionado.ayuda}</span>
  </label>
  {tipo==="TARDANZA"&&<label className="flex flex-col gap-2 text-sm font-semibold sm:col-span-2">
   ¿Cuántos minutos llegó tarde?
   <input type="number" name="minutos_tardanza" min={1} max={1440} step={1}
    placeholder="Por ejemplo: 20" required className="rounded-xl border p-3"/>
  </label>}
  <label className="flex flex-col gap-2 text-sm font-semibold sm:col-span-2">
   Nota opcional (máximo 500 caracteres)
   <textarea name="observacion" maxLength={500} rows={2}
    className="rounded-xl border border-slate-300 p-3"
    placeholder="Escribe un detalle breve y sin información personal sensible"/>
  </label>
  <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900 sm:col-span-2">
   Guardar este registro no descuenta dinero ni aprueba una falta.
   Las incidencias requieren revisión cuando corresponda.
  </p>
  <button type="submit" className="rounded-xl bg-brand px-5 py-3 font-bold text-white hover:bg-brand-strong sm:col-span-2">
   Guardar registro
  </button>
 </form>;
}
