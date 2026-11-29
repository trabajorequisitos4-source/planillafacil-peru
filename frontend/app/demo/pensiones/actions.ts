"use server";

import { createClient } from "../../../lib/supabase/server";

export type EstadoSimulacion = {
  error: string;
  resultado: null | {
    periodo: string;
    remuneracion: number;
    sistema: string;
    afp: string | null;
    tipoComision: string | null;
    aporte: number;
    seguro: number;
    comision: number;
    descuento: number;
    neto: number;
    comisionSaldoAnual: number | null;
  };
};

const inicial: EstadoSimulacion = { error: "", resultado: null };
export { inicial };

export async function simularPension(
  _estadoAnterior: EstadoSimulacion,
  formData: FormData,
): Promise<EstadoSimulacion> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return { error: "La sesión terminó. Vuelve a iniciar sesión.", resultado: null };
  }

  const id = String(formData.get("id_trabajador") ?? "");
  const mes = String(formData.get("periodo") ?? "");
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)
      || !/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) {
    return { error: "Selecciona un trabajador y un mes válido.", resultado: null };
  }

  const { data, error } = await supabase.rpc("simular_pension_trabajador_demo", {
    p_id_trabajador: id,
    p_periodo: `${mes}-01`,
  });

  if (error || !data || typeof data !== "object" || !("calculo" in data)) {
    return {
      error: "No se pudo calcular. Verifica que el trabajador tenga ONP/AFP y que existan tasas aprobadas para ese periodo.",
      resultado: null,
    };
  }
  const item = data as Record<string, unknown>;
  const c = item.calculo as Record<string, unknown> | null;
  if (!c) return { error: "La simulación no devolvió resultados.", resultado: null };

  const numero = (v: unknown) => Number(v);
  return {
    error: "",
    resultado: {
      periodo: String(item.periodo),
      remuneracion: numero(item.remuneracion),
      sistema: String(item.sistema_pension),
      afp: item.afp == null ? null : String(item.afp),
      tipoComision: item.tipo_comision == null ? null : String(item.tipo_comision),
      aporte: numero(c.aporte_fondo),
      seguro: numero(c.prima_seguro),
      comision: numero(c.comision_sueldo),
      descuento: numero(c.descuento_total),
      neto: numero(c.neto_estimado),
      comisionSaldoAnual: c.comision_anual_saldo_pct == null
        ? null : numero(c.comision_anual_saldo_pct),
    },
  };
}
