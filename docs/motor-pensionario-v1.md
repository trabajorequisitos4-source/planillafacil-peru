# Motor pensionario versionado — fase 1

**Estado:** funciones instaladas en Supabase y semillas oficiales de noviembre de 2026 guardadas como **PENDIENTE**. Aún no se integra el motor en el frontend ni se aprueban tasas para uso operativo.

## Fuentes y periodo
- ONP: 13% — SUNAT, https://www.gob.pe/7944.
- AFP: SBS, devengue 2026-11: https://www.sbs.gob.pe/app/spp/empleadores/comisiones_spp/Paginas/comision_prima.aspx
- Todas las filas: inicio inclusivo 2026-11-01, fin exclusivo 2026-12-01. No extrapolar a meses sin revisar.

## Semántica
- `AFP_APORTE` y `AFP_PRIMA` usan alcance GENERAL.
- `AFP_TOPE_SEGURO` limita la base de la prima, **no** el aporte al fondo.
- `AFP_COMISION_FLUJO` corresponde al porcentaje de remuneración por administradora.
- `AFP_COMISION_SALDO` es una tasa **anual** sobre activos administrados: se informa aparte y no se descuenta mensualmente del sueldo.
- Las funciones consultan solamente versiones APROBADO. Si falta un parámetro, **fallan explícitamente** en lugar de usar una tasa inventada.
- `neto_estimado` no representa una boleta completa: solo resta descuentos pensionarios.

## Pruebas ejecutadas el 2026-11-29
En una transacción temporal se marcaron las tasas como aprobadas, se ejecutaron tres casos y se revirtieron los cambios:
- Remuneración S/ 1500 ONP: descuento S/ 195.00, neto S/ 1305.00.
- Remuneración S/ 1500 AFP Hábitat flujo: 150 + 20.55 + 22.05 = S/ 192.60; neto S/ 1307.40.
- Remuneración S/ 1500 AFP Hábitat saldo: 150 + 20.55 + 0 = S/ 170.55; neto S/ 1329.45; tasa anual sobre saldo 1.25%.
- Tras `ROLLBACK`: 12 versiones PENDIENTE, 0 APROBADO.

## Pendientes antes de usar en planillas reales
1. Definir cuenta y rol global de aprobación, con trazabilidad auténtica.
2. Implementar flujo administrativo de aprobación y protección de inmutabilidad de versiones aprobadas.
3. Probar casos de remuneración máxima asegurable, falta de tasas, concurrencia e intervalos.
4. Capturar sistema pensionario, tasa y resultado en **snapshot histórico** al generar cada planilla. Actualmente el detalle demo conserva remuneración bruta únicamente.
5. Integrar cálculos a una vista de simulación, sin alterar planillas ya emitidas.
