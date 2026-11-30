# Estimación de ingreso parcial — fase ilustrativa

**Fecha:** 2026-11-29.

La RPC `public.estimar_ingreso_parcial_demo(date)` lee únicamente los trabajadores del demo activo del usuario autenticado. No modifica salarios, trabajadores, planillas ni snapshots.

## Regla educativa
- Si ingreso anterior o igual al día 1 del mes: remuneración mensual íntegra y base de 30 días.
- Si ingreso posterior al día 1: días calendario del ingreso hasta fin de mes (incluyendo ingreso), máximo 30; remuneración referencial `round(sueldo_mensual * dias_base_30 / 30, 2)`.
- Si fecha de ingreso es posterior al último día del periodo, no incluye al trabajador.
- **No representa una liquidación laboral oficial.** Falta validar metodología por régimen, ausencias, días no computables, descansos, jornada parcial y reglas de cálculo de mes con 28/29/31 días.

## Pruebas realizadas en Supabase (transacciones revertidas)
- Seis trabajadores del demo existente con ingreso 01/11/2026: 6 elegibles, remuneración de referencia total S/ 13.900.
- Trabajador ficticio S/ 2400 ingresando 15/11/2026: 16 días, S/ 1280 referenciales; diciembre completo S/ 2400; octubre no aparece.
- Trabajador ficticio S/ 3000 ingresando 15/02/2027: 14 días, S/ 1400; marzo íntegro S/ 3000; enero no aparece.
- RLS entre cuentas: otra cuenta autenticada no puede leer el entorno ni invocar la simulación consolidada del propietario.
- Tras los rollbacks: 6 trabajadores originales, 2 planillas originales, 0 snapshots.

## Frontend
- Ruta `/demo/ingresos-parciales`.
- Acceso desde `/demo/planillas`.
- No se han ejecutado `npm run lint` ni `npm run build` para este último cambio desde el conector. La compilación y el funcionamiento visual están **pendientes de verificación**.

## Restricciones
No integrar la remuneración proporcional en la emisión de planillas reales hasta validar con documentación laboral oficial, contador laboral y casos límite; la nueva función es informativa.
