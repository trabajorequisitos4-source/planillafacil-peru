# Prueba del motor con cuatro trabajadores

Prueba ejecutada en Supabase el 29-11-2026 para noviembre 2026.

**Método:** se utilizó una transacción que inserta tres trabajadores ficticios adicionales y sustituye de forma temporal la planilla demo preexistente; la prueba completa finalizó con `ROLLBACK` y una consulta que confirmó las cantidades originales. Este procedimiento **no es para ejecutar en producción** ni sobre datos reales.

| Sistema | Remuneración | Descuento | Neto |
|---|---:|---:|---:|
| AFP Integra / flujo | S/ 1.500,00 | S/ 193,80 | S/ 1.306,20 |
| ONP | S/ 1.500,00 | S/ 195,00 | S/ 1.305,00 |
| AFP Hábitat / saldo | S/ 2.000,00 | S/ 227,40 | S/ 1.772,60 |
| AFP Profuturo / flujo | S/ 3.000,00 | S/ 391,80 | S/ 2.608,20 |
| **Total** | **S/ 8.000,00** | **S/ 1.008,00** | **S/ 6.992,00** |

Verificaciones: 4 snapshots ligados a sus detalles; 13 referencias a versiones de parámetros en total; la AFP por saldo no resta comisión anual del sueldo; la creación duplicada del mismo periodo es rechazada; el `ROLLBACK` preservó 1 trabajador, 1 planilla y 1 detalle, 0 snapshots.

Además, se verificó un sueldo de S/ 20.000 con AFP Hábitat/saldo: aporte S/ 2.000, prima limitada por tope S/ 174,44 y descuento pensionario S/ 2.174,44. Se confirmó error por ausencia de tasa aprobada en diciembre de 2026.

Ver pruebas ejecutables de solo lectura en `db/tests/001_regresion_pensiones_noviembre_2026.sql`.

La simulación demo todavía no calcula prorrateos, Impuesto a la Renta ni otros beneficios y descuentos; no debe usarse como boleta real.
