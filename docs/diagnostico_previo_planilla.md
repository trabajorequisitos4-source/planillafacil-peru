# Diagnóstico previo a planillas — fase de seguridad

## Objetivo
La función `diagnostico_previo_planilla_demo(periodo)` presenta comprobaciones explicables **sin modificar trabajadores, tasas, planillas o ajustes**. Requiere el propietario de una demostración activa.

## Controles
1. Trabajadores elegibles para el periodo.
2. El motor ONP/AFP existente puede calcular con parámetros aprobados para ese mes.
3. Reglas laborales integrales: **BLOQUEADO por diseño** mientras no exista motor contable/legal aprobado. El catálogo jurídico preliminar no autoriza pagos.
4. Ajustes hipotéticos activos (informativo o requiere revisión): no forman parte de deducciones legales.

La pantalla `/demo/diagnostico-planilla` presenta estos controles, y está enlazada desde `/demo/planillas`.

## QA
- Noviembre 2026 devuelve PENSIONES=OK, pero REGLAS_LABORALES=BLOQUEADO.
- Diciembre 2026 devuelve PENSIONES=BLOQUEADO por falta de tasas aprobadas.
- Otra identidad sin demo no puede ejecutar el reporte.
- `anon` no tiene EXECUTE.
- Sin cambios de datos. Las dos planillas históricas permanecen intactas.
- El diagnóstico no evita llamar a los RPCs pensionarios ya existentes, ni es una guardia global de toda ruta; su propósito es **informativo** y mostrar límites de preparación, no proclamar seguridad de emisión. Para generar nómina legal será imprescindible que una futura RPC de cierre compruebe estas condiciones server-side.
- Archivo de pruebas: `db/tests/014_diagnostico_previo_planilla.sql`.

## Fuentes y seguimiento
Ver `docs/matriz-conceptos-laborales.md` y las referencias SUNAT/MTPE del catálogo. No hay cálculos legales nuevos ni tasas oficiales adicionales aprobadas.
