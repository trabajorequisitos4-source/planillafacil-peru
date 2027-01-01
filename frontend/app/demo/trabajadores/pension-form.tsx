
"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { guardarPension } from "./pension-actions";

type Props = {
  idTrabajador: string;
  sistemaActual: string;
  afpActual: string | null;
  comisionActual: string | null;
};

function BotonGuardar() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-strong disabled:opacity-50"
    >
      {pending ? "Guardando..." : "Guardar cambios"}
    </button>
  );
}

function PensionFormEditor({
  idTrabajador,
  sistemaActual,
  afpActual,
  comisionActual,
}: Props) {
  const [editando, setEditando] = useState(false);
  const [sistema, setSistema] = useState(sistemaActual);
  const [afp, setAfp] = useState(afpActual ?? "");
  const [comision, setComision] = useState(
    comisionActual ?? ""
  );

  function cancelar() {
    setSistema(sistemaActual);
    setAfp(afpActual ?? "");
    setComision(comisionActual ?? "");
    setEditando(false);
  }

  if (!editando) {
    return (
      <div className="flex min-w-48 flex-col items-start gap-2">
        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${
            sistemaActual === "SIN_ASIGNAR"
              ? "bg-amber-100 text-amber-800"
              : "bg-green-100 text-green-800"
          }`}
        >
          {sistemaActual === "SIN_ASIGNAR"
            ? "Sin asignar"
            : sistemaActual}
        </span>

        {sistemaActual === "AFP" && (
          <p className="text-xs text-slate-600">
            {afpActual} · Comisión {comisionActual}
          </p>
        )}

        <button
          type="button"
          onClick={() => setEditando(true)}
          className="rounded-lg border border-slate-300 bg-surface px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Editar
        </button>
      </div>
    );
  }

  return (
    <form
      action={guardarPension}
      className="flex min-w-48 flex-col gap-3"
    >
      <input
        type="hidden"
        name="id_trabajador"
        value={idTrabajador}
      />

      <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
        Sistema pensionario

        <select
          name="sistema_pension"
          value={sistema}
          onChange={(e) => {
            setSistema(e.target.value);
            setAfp("");
            setComision("");
          }}
          className="rounded-lg border border-slate-300 bg-surface p-2 text-sm text-slate-900"
        >
          <option value="SIN_ASIGNAR">Sin asignar</option>
          <option value="ONP">ONP</option>
          <option value="AFP">AFP</option>
        </select>
      </label>

      {sistema === "AFP" && (
        <>
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
            Administradora AFP

            <select
              name="afp"
              value={afp}
              onChange={(e) => setAfp(e.target.value)}
              required
              className="rounded-lg border border-slate-300 bg-surface p-2 text-sm text-slate-900"
            >
              <option value="">Selecciona AFP</option>
              <option value="HABITAT">Hábitat</option>
              <option value="INTEGRA">Integra</option>
              <option value="PRIMA">Prima</option>
              <option value="PROFUTURO">Profuturo</option>
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
            Tipo de comisión

            <select
              name="tipo_comision"
              value={comision}
              onChange={(e) => setComision(e.target.value)}
              required
              className="rounded-lg border border-slate-300 bg-surface p-2 text-sm text-slate-900"
            >
              <option value="">Selecciona comisión</option>
              <option value="FLUJO">Flujo</option>
              <option value="SALDO">Saldo</option>
            </select>
          </label>
        </>
      )}

      <div className="flex flex-wrap gap-2">
        <BotonGuardar />

        <button
          type="button"
          onClick={cancelar}
          className="rounded-lg border border-slate-300 bg-surface px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Cancelar
        </button>
      </div>
    </form>
  );
}

/**
 * Cuando el servidor devuelve una nueva configuracion, React monta
 * un editor nuevo con esos valores sin sincronizar estado en un effect.
 */
export default function PensionForm(props: Props) {
  const clave = [
    props.idTrabajador,
    props.sistemaActual,
    props.afpActual ?? "",
    props.comisionActual ?? "",
  ].join(":");

  return <PensionFormEditor key={clave} {...props} />;
}
