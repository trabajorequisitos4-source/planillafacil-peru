-- PlanillaFácil Perú / 046.
-- Restricciones simples para impedir almacenar snapshots pensionarios
-- matemáticamente inconsistentes. No recalcula ni modifica registros previos.
-- No autoriza planillas ni pagos reales.
ALTER TABLE public.demo_pension_snapshots
  ADD CONSTRAINT snapshot_descuento_coincide_componentes
  CHECK (
    abs(
      round(descuento_total,2)
      - round(aporte_fondo + prima_seguro + comision_sueldo,2)
    ) <= 0.01
  );

ALTER TABLE public.demo_pension_snapshots
  ADD CONSTRAINT snapshot_neto_no_negativo
  CHECK (neto_estimado >= 0);

COMMENT ON CONSTRAINT snapshot_descuento_coincide_componentes
  ON public.demo_pension_snapshots IS
  'Los descuentos pensionarios almacenados deben coincidir con la suma de componentes (tolerancia S/ 0.01).';

COMMENT ON CONSTRAINT snapshot_neto_no_negativo
  ON public.demo_pension_snapshots IS
  'No almacenar netos pensionarios estimados negativos; no implica validez legal de pagos.';
