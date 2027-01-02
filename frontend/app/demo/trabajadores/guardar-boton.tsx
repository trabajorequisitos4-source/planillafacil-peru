"use client";
import {useFormStatus} from "react-dom";
export default function GuardarBoton(){const {pending}=useFormStatus();return <div className="w-full space-y-2"><button type="submit" disabled={pending} aria-disabled={pending} className="w-full rounded-xl bg-brand px-5 py-3 font-semibold text-white hover:bg-brand-strong disabled:cursor-wait disabled:opacity-60">{pending?"Guardando trabajador…":"Guardar trabajador"}</button><p aria-live="polite" className="text-sm text-slate-600">{pending?"Estamos registrando los datos. No vuelvas a presionar.":""}</p></div>;}
