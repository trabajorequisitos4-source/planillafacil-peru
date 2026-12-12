# Simulación consolidada de pensiones — 29/11/2026

La función `public.simular_planilla_pensionaria_demo(p_periodo date)` permite revisar los descuentos pensionarios de todos los trabajadores del demo activo, **sin insertar ni modificar planillas o snapshots**.

## Resultado con seis empleados ficticios
- **Periodo:** noviembre 2026 (único periodo con tasas aprobadas).
- **Trabajadores:** 6.
- **Remuneraciones brutas:** S/ 13.900,00.
- **Descuentos ONP/AFP:** S/ 1.731,90.
- **Neto estimado pensionario:** S/ 12.168,10.
- Se validó la suma mediante una transacción de prueba como usuario autenticado con `ROLLBACK`.

## Precauciones
- Esta función simula la configuración **actual** de los trabajadores. No representa una planilla histórica ya emitida.
- La fecha debe ser el primer día del mes.
- Bloquea periodos sin todas las tasas aprobadas; exige que todos tengan ONP/AFP asignado.
- No calcula ingresos a mitad de mes (prorrateo pendiente), IR de quinta, CTS, gratificaciones, Essalud ni otros conceptos de una planilla real.
- No concede acceso entre entornos demo: el propietario se obtiene de `auth.uid()` y se comprueba vigencia.
- Si un usuario cambia AFP o sueldo, la simulación podrá variar. Los snapshots de planillas ya emitidas, cuando existan, no se actualizan.
- Se detectaron dos simulaciones básicas existentes en Supabase: noviembre 2026 (1 detalle) y diciembre 2026 (6 detalles). No tienen snapshots históricos pensionarios.

## Interfaz
- Ruta nueva: `/demo/resumen-pensiones`.
- Acceso desde `/demo/planillas`.
- Muestra totales y desglose por trabajador.
- Consultar noviembre de 2026. El selector del mes permite probar el bloqueo de otros periodos.
