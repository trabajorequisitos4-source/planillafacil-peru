# Escenarios de conceptos — tres pasos del 29/11/2026

## Paso 1: catálogo y ajustes
- `demo_conceptos_simulacion`: tres códigos de propósito educativo, ingreso adicional, ajuste positivo y ajuste negativo.
- `demo_ajustes_simulacion` contiene periodo, trabajador, concepto, importe positivo en soles, nota y estado activo, con aislamiento RLS del propietario.
- RPCs `crear_ajuste_simulacion_demo` y `desactivar_ajuste_simulacion_demo`: requieren propietario y demo activa. No se borran ajustes; desactivar conserva auditoría.
- Máximo 20 ajustes activos por trabajador y mes. No afectan planillas históricas.

## Paso 2: motor explicable
- `simular_escenario_conceptos_demo` reutiliza `simular_planilla_pensionaria_demo` y sus parámetros ONP/AFP aprobados por periodo.
- El motor presenta **por separado** sueldo base, pensión, ingresos hipotéticos, reducciones hipotéticas y neto referencial.
- Los ajustes **no** cambian la base pensionable, la declaración tributaria ni el sueldo contratado. No calcula EsSalud, renta de quinta, CTS, gratificaciones, vacaciones o ausencia laboral.
- Los ajustes negativos o neto negativo activan indicador de revisión; **ningún descuento negativo hipotético representa un descuento autorizado**.
- Sin persistir resultados ni generar planillas.

## Paso 3: UI y seguridad
- `/demo/escenarios-planilla`: indicadores, detalle de seis trabajadores, formulario y desactivación de ajustes.
- Acceso desde `/demo/planillas`.
- Prueba reversible: Carlos con sueldo S/1500 y pensión S/193.80; neto base S/1306.20. Ingreso +S/125.25 y descuento hipotético S/30.15 producen neto S/1401.30. Desactivar reducción lleva a S/1431.45. Pensión permanece sin cambio.
- Prueba con otra cuenta: no puede crear ajustes ni consultar escenario ajeno.
- Autenticados sin INSERT directo a tabla ni UPDATE de auditoría; anon no ejecuta RPC.
- No se han creado ajustes persistentes en QA y las dos planillas anteriores se conservaron.

## Para producción
No utilizar este escenario para pagar sueldos. Antes de modelar conceptos reales deben definirse su naturaleza remunerativa, base afectable ONP/AFP, IR quinta, EsSalud, CTS/gratificación, topes, excepciones, vigencias y documentación legal, con revisión contable y cálculos independientes.
