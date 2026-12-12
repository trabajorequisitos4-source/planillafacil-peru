"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { crearInvitacionEmpresa, type ResultadoInvitacion } from "./actions";

type Empresa = { id_empresa: string; razon_social: string; estado_verificacion: string };

export default function InvitarForm({ empresas }: { empresas: Empresa[] }) {
  const router = useRouter();
  const [cargando, setCargando] = useState(false);
  const [resultado, setResultado] = useState<ResultadoInvitacion>({});
  const [correo, setCorreo] = useState("");
  async function enviar(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCargando(true);
    setResultado({});
    try {
      const form = new FormData(event.currentTarget);
      const res = await crearInvitacionEmpresa(form);
      setResultado(res);
      if (res.enlace) router.refresh();
    } catch {
      setResultado({ error: "No se pudo conectar. Intenta de nuevo." });
    } finally {
      setCargando(false);
    }
  }
  const asunto = "Invitación a PlanillaFácil Perú";
  const mensaje = resultado.enlace
    ? `Hola, te invito a colaborar en PlanillaFácil Perú. Abre este enlace e inicia sesión con el correo al que se envió. Si aún no tienes cuenta, necesitarás registrarte y verificar el correo antes de aceptar (vence en 7 días):\n\n${resultado.enlace}\n\nEste enlace solo funciona para el correo invitado.`
    : "";
  const gmail = resultado.enlace
    ? `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(resultado.correo ?? "")}&su=${encodeURIComponent(asunto)}&body=${encodeURIComponent(mensaje)}`
    : "";
  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-bold">Invitar colaborador</h2>
      <p className="text-sm text-slate-600">
        Un enlace solo no da acceso. La persona deberá confirmar el mismo correo y aceptar. Para las pruebas actuales, invita a alguien que ya tenga una cuenta verificada; las cuentas nuevas necesitan el envío de confirmación por SMTP.
      </p>
      <form onSubmit={enviar} className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-semibold">
          Empresa
          <select name="empresa" required className="mt-2 w-full rounded-xl border p-3">
            {empresas.map(e => <option key={e.id_empresa} value={e.id_empresa}>{e.razon_social}</option>)}
          </select>
        </label>
        <label className="block text-sm font-semibold">
          Rol
          <select name="rol" className="mt-2 w-full rounded-xl border p-3">
            <option value="REVISOR">Revisor (sin acceso a pagos)</option>
            <option value="CONTADOR">Contador</option>
            <option value="RRHH">Recursos Humanos</option>
          </select>
        </label>
        <label className="block text-sm font-semibold sm:col-span-2">
          Correo del invitado
          <input type="email" autoComplete="off" required name="correo" maxLength={254}
            value={correo} onChange={e=>setCorreo(e.target.value)}
            placeholder="colaborador@ejemplo.com"
            className="mt-2 w-full rounded-xl border p-3"/>
        </label>
        <button disabled={cargando} type="submit" className="rounded-xl bg-[#4a55db] px-5 py-3 font-bold text-white disabled:opacity-50 sm:col-span-2">
          {cargando ? "Creando invitación…" : "Generar invitación segura"}
        </button>
      </form>
      {resultado.error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{resultado.error}</p>}
      {resultado.enlace && (
        <section aria-label="Enlace de invitación" className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <p className="font-bold text-emerald-950">Invitación creada para {resultado.correo}</p>
          <p className="text-xs text-emerald-900">El enlace se muestra una sola vez. Cópialo ahora y compártelo únicamente con la persona invitada. El sistema no lo envía automáticamente.</p>
          <input readOnly aria-label="Enlace de invitación" value={resultado.enlace}
            onFocus={e=>e.currentTarget.select()} className="w-full rounded-lg border border-emerald-200 bg-white p-3 text-xs"/>
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={()=>navigator.clipboard.writeText(resultado.enlace!)}
              className="rounded-lg border border-emerald-400 bg-white px-4 py-2 text-sm font-bold text-emerald-900">
              Copiar enlace
            </button>
            <a href={gmail} target="_blank" rel="noreferrer"
              className="rounded-lg bg-emerald-800 px-4 py-2 text-sm font-bold text-white">
              Preparar correo en Gmail ↗
            </a>
          </div>
          <p className="text-xs text-emerald-900">Gmail abrirá un borrador: revisa el destinatario y pulsa «Enviar» manualmente.</p>
        </section>
      )}
    </div>
  );
}
