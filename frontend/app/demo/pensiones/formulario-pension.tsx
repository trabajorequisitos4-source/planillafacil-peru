"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { simularPension, type EstadoSimulacion } from "./actions";

const inicial: EstadoSimulacion = { error: "", resultado: null };

type Trabajador = {
  id_trabajador: string;
  nombres: string;
  apellidos: string;
  sistema_pension: string;
};

const soles = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
});

function Boton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white disabled:opacity-50"
    >
      {pending ? "Calculando..." : "Calcular pensión"}
    </button>
  );
}

export default function FormularioPension({
  trabajadores,
}: {
  trabajadores: Trabajador[];
}) {
  const [estado, accion] = useActionState(simularPension, inicial);
  return (
    <section className="mt-6 rounded-2xl bg-white p-6 shadow">
      <h2 className="text-xl font-bold">Simulación pensionaria</h2>
      <form action={accion} className="mt-4 flex flex-col gap-4">
        <label className="flex flex-col gap-2 text-sm">
          Trabajador
          <select name="id_trabajador" required className="rounded-lg border p-3">
            <option value="">Selecciona un trabajador</option>
            {trabajadores.map((t) => (
              <option key={t.id_trabajador} value={t.id_trabajador}>
                {t.nombres} {t.apellidos} — {t.sistema_pension}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-2 text-sm">
          Mes de cálculo
          <input name="periodo" type="month" required
            defaultValue="2026-11" className="rounded-lg border p-3"/>
        </label>
        <div><Boton /></div>
      </form>

      {estado.error && (
        <p role="alert" className="mt-5 rounded-lg bg-amber-50 p-4 text-amber-900">
          {estado.error}
        </p>
      )}
      {estado.resultado && (
        <div className="mt-6 space-y-2 rounded-xl bg-slate-100 p-5">
          <h3 className="font-bold">
            Resultado: {estado.resultado.sistema}
            {estado.resultado.afp ? ` — ${estado.resultado.afp}` : ""}
          </h3>
          <p>Remuneración: {soles.format(estado.resultado.remuneracion)}</p>
          <p>Aporte: {soles.format(estado.resultado.aporte)}</p>
          <p>Prima de seguro: {soles.format(estado.resultado.seguro)}</p>
          <p>Comisión sobre sueldo: {soles.format(estado.resultado.comision)}</p>
          <p className="font-semibold">Descuento pensionario: {soles.format(estado.resultado.descuento)}</p>
          <p className="font-bold">Neto estimado: {soles.format(estado.resultado.neto)}</p>
          {estado.resultado.comisionSaldoAnual !== null && (
            <p className="text-sm text-slate-600">
              Comisión anual sobre saldo: {estado.resultado.comisionSaldoAnual} %.
              No se descuenta del sueldo en esta simulación.
            </p>
          )}
          <p className="text-xs text-slate-600">
            No incluye impuesto a la renta ni otros descuentos o beneficios.
            Esta simulación no modifica las planillas existentes.
          </p>
        </div>
      )}
    </section>
  );
}
