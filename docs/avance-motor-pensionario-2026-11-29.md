# Estado de desarrollo del motor ONP/AFP — 29 de noviembre de 2026

## Hecho
- Se crearon los parámetros y versiones laborales en Supabase; hay 12 valores de noviembre 2026 en estado **PENDIENTE**.
- Funciones `obtener_tasa_pension_aprobada` y `calcular_pension_periodo` con valores según fecha y administradora.
- Flujo de aprobación, administrador global separado del dueño de una empresa, protección de inmutabilidad, controles de solapamiento.
- Tabla `demo_pension_snapshots` para resultados históricos; **no se rellenaron datos existentes**.
- Función de simulación `simular_pension_trabajador_demo` verifica autenticación, propiedad de la demo y vigencia.
- Pantallas `/demo/pensiones` y `/admin/parametros` preparadas en la rama, **pendientes de compilación y pruebas locales**.

## Precauciones
- `app_private.aprobadores_laborales` no tiene miembros. **No asignar automáticamente un usuario de empresa como administrador global.** La designación inicial requiere comprobación explícita de identidad y asignación privilegiada.
- Un usuario autenticado que no figure en la lista no puede listar tasas pendientes ni aprobar.
- Las 12 tasas **no están aprobadas**. Hasta aprobarlas, la UI informa que no se pueden usar.
- El snapshot requiere un mecanismo futuro de escritura atómica cuando se emita una planilla nueva. No usar la tabla como prueba de cálculo histórico todavía.
- En este punto la página demo simula sin guardar y no altera las planillas existentes.
- Las tasas de un mes no deben usarse para otro mes sin validar fuentes oficiales vigentes. Las tasas de comisión por saldo son anuales sobre activos administrados; no son descuento mensual del sueldo.
- Las migraciones remotas están registradas en Supabase. Los archivos `db/changes` documentan el SQL, pero **no equivalen por sí solos a un baseline completo de todas las tablas**.

## Pruebas confirmadas desde Supabase
- Aprobación temporal dentro de transacción con administrador simulado y posterior rollback.
- Una versión aprobada rechazó modificación.
- Sin tasas aprobadas, el cálculo falla expresamente.
- El rol `anon` no ejecuta la RPC de aprobación.
- Los usuarios normales no tienen INSERT de snapshots.
- RLS activado en `demo_pension_snapshots`.
- Después de rollback: cero administradores designados, cero aprobaciones, cero snapshots nuevos; el detalle histórico permanece.

## Por verificar en el frontend
1. `npm run lint`
2. `npm run build`
3. `npm run dev`; navegación, restricciones y mensajes en `/demo/pensiones` y `/admin/parametros`.
4. Cuando se designe responsable, confirmar aprobación real y verificación cruzada de valores con fuentes oficiales.
5. Implementar snapshot automático e irreversible al generar nuevas planillas; testear múltiples trabajadores y efectos de cambio de periodo.
