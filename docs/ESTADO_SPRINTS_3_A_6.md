# Sprints 3 a 6: estado al 1 de enero de 2027

| Sprint | Alcance | Migraciones | Prueba SQL | Casos aprobados |
|---|---|---|---|---|
| 3 | Novedades y planilla mensual (HU025–HU033) | 060–063 | 050 | 14 |
| 4 | Gratificaciones, CTS, vacaciones, liquidaciones (HU034–HU049) | 064 | 051 | 21 |
| 5 | Boletas y archivos PLAME, AFPnet, banco (HU050–HU058) | 065 | 052 | 12 |
| 6 | Alertas, panel de costos y portal del trabajador (HU059–HU068) | 066 | 053 | 10 |

## Cómo probar
- Las pantallas de los Sprints 3 a 6 se habilitan con `MYPE_PILOTO_ENABLED=true`, solo en Preview o en local.
- Cada prueba de `db/tests` termina en `ROLLBACK` y no deja datos.
- Pruebas de cálculo: `cd frontend && node --experimental-strip-types --test lib/mype/*.test.mjs`.

## Límites conocidos
- La boleta lleva una huella SHA-256, no una firma digital.
- Los recordatorios y enlaces se envían a mano (correo o WhatsApp); no hay envío programado.
- Los archivos PLAME, AFPnet y banco no se han cargado en los sistemas reales.
- Los días hábiles de las alertas no descuentan feriados.
- El portal identifica al trabajador por el correo confirmado que la empresa registró en «Datos de pago».
