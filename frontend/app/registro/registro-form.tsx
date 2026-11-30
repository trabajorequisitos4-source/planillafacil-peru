"use client";

import { useState } from "react";
import Link from "next/link";
import { createClient } from "../../lib/supabase/client";

const ORIGEN="https://planillafacil-peru.vercel.app";
export default function RegistroForm({ codigo }: { codigo: string }) {
  const [correo,setCorreo]=useState("");
  const [clave,setClave]=useState("");
  const [confirmar,setConfirmar]=useState("");
  const [cargando,setCargando]=useState(false);
  const [mensaje,setMensaje]=useState("");
  const [error,setError]=useState("");
  async function registrar(event:React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMensaje("");
    if (!/^[0-9a-f]{64}$/.test(codigo)) {
      setError("Necesitas un enlace de invitación válido para registrarte.");
      return;
    }
    if (clave.length<12 || clave!==confirmar) {
      setError("Utiliza una contraseña de al menos 12 caracteres y confirma que coincida.");
      return;
    }
    setCargando(true);
    try {
      const supabase=createClient();
      const continuar="/invitacion/aceptar?codigo="+codigo;
      const callback=ORIGEN+"/auth/callback?next="+encodeURIComponent(continuar);
      const { error: signupError } = await supabase.auth.signUp({
        email:correo.trim().toLowerCase(),
        password:clave,
        options:{ emailRedirectTo:callback },
      });
      if(signupError) {
        setError("No se pudo completar el registro. Comprueba el correo o inténtalo más tarde.");
      } else {
        setClave("");
        setConfirmar("");
        setMensaje("Si el registro pudo procesarse, recibirás un correo para verificar la cuenta. Después, vuelve al enlace de invitación para aceptarla. Si ya tienes cuenta, inicia sesión en lugar de registrarte.");
      }
    } catch {
      setError("No se pudo conectar al servicio de registro.");
    } finally {
      setCargando(false);
    }
  }
  return (
    <form onSubmit={registrar} className="mt-6 space-y-4">
      <label className="block text-sm font-semibold">Correo invitado
        <input value={correo} onChange={e=>setCorreo(e.target.value)} type="email"
          name="email" autoComplete="email" required maxLength={254}
          className="mt-2 w-full rounded-xl border p-3" placeholder="correo@ejemplo.com"/>
      </label>
      <label className="block text-sm font-semibold">Contraseña
        <input type="password" value={clave} onChange={e=>setClave(e.target.value)}
          required minLength={12} maxLength={128} autoComplete="new-password"
          className="mt-2 w-full rounded-xl border p-3"/>
      </label>
      <label className="block text-sm font-semibold">Repetir contraseña
        <input type="password" value={confirmar} onChange={e=>setConfirmar(e.target.value)}
          required minLength={12} maxLength={128} autoComplete="new-password"
          className="mt-2 w-full rounded-xl border p-3"/>
      </label>
      <button type="submit" disabled={cargando} className="w-full rounded-xl bg-[#4a55db] px-5 py-3 font-bold text-white disabled:opacity-60">
        {cargando?"Registrando…":"Crear cuenta"}
      </button>
      {error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {mensaje&&<p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">{mensaje}</p>}
      <p className="text-center text-xs text-slate-600">
        ¿Ya estás registrado? <Link href={"/login?continuar="+encodeURIComponent("/invitacion/aceptar?codigo="+codigo)} className="font-bold text-[#4a55db] underline">Inicia sesión</Link>
      </p>
    </form>
  );
}
