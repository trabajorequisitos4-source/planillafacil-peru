# Avance backend — 30/11/2026

## Cambio desplegado en Supabase
Migración 046: añade dos CHECK a demo_pension_snapshots:
1. descuento_total debe coincidir (tolerancia de un céntimo) con aporte_fondo + prima_seguro + comision_sueldo.
2. neto_estimado no puede ser negativo.

Los detalles de planillas previos no se cambiaron. La tabla de snapshots tenía 0 registros al aplicar la migración; no existía riesgo de modificar snapshots anteriores.

## Pruebas ejecutadas
- 031: transacción BEGIN/ROLLBACK con intento de inserción incoherente (rechazado), intento de neto negativo (rechazado) y snapshot coherente (aceptado y revertido). Confirmación: 0 snapshots permanentes.
- 032: dos cuentas QA sin rol aprobador no pueden aprobar versiones laborales ni listar tasas reservadas; función es_aprobador_laboral devuelve false.
- 033: usuario A visualiza su único objeto de Storage; cuenta B no ve ese archivo. Bucket privado, límite 5 MB, MIME: PDF, JPEG, PNG. Prueba SQL, NO URL firmada por HTTP.
- 034: intento reversible de registrar incidencia en periodo CERRADO es denegado por trigger preexistente. No se necesita corregir la función por duplicación.
- Los antiguos tests 026-030 prueban aislamiento y aritmética de pensiones, y la migración 044 bloquea la vía de planillas históricas sin snapshot.

## Límites
- Estas restricciones comprueban las sumas **cuando hay un snapshot**; NO garantizan que todo detalle antiguo tenga uno. El historial de noviembre/diciembre sigue con faltantes ya detectados.
- SQL ejecutado con JWT simulado y transacciones, no sesiones reales desde navegador.
- Ninguna regla implica autorización de pago de sueldos reales.
- La validación final y atómica de cardinalidad de snapshots sigue como código NO aplicado en PR 10 hasta contar con pruebas autorizadas.
- No se cambió Supabase Free, las variables de Vercel ni los componentes del frontend.

## Próximo bloqueo manual
Prueba de dos cuentas en navegadores independientes; seguir docs/QA_MANUAL_DOS_SESIONES_VERCEL.md y comunicar resultados sin credenciales. Luego se pueden cerrar los controles HTTP/Storage restantes y revisar cambios sin asumir acceso externo.

## Asuntos abiertos
- 27 RPC SECURITY DEFINER accesibles por authenticated: revisar operaciones una a una.
- Avisos Auth y extensión del plan existente, intocables por instrucción del usuario.
- Regímenes, EsSalud, quinta categoría, CTS, gratificaciones, vacaciones, cese: requieren motor integrado y verificación jurídica-contable actualizada.
- Alinear PR dependientes antes de merge; nunca fusionar por la fuerza.
