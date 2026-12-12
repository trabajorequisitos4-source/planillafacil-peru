# Recuperación de SQL histórico 043 — no volver a aplicar sin comparación

El 12/12/2026 se confirmó que `public.auditar_integridad_planilla_demo(date)` ya existe en Supabase `rmopmultnqrdyksyzthw`. Este informe es una función **de solo lectura**: busca remuneraciones negativas, detalles duplicados, referencias cruzadas, snapshots pensionarios faltantes y diferencias aritméticas. Devuelve siempre que la validez legal sigue sin certificar.

Los scripts `db/changes/043_auditoria_integridad_planilla_demo.sql` y `db/tests/025_integridad_historico_planilla_demo.sql` se recuperaron de la PR histórica #7 porque no estaban en `main`. **No se ejecutó otra vez la función 043 ni se modificó el esquema.**

### Comprobación ejecutada
- Test 025 bajo `BEGIN/ROLLBACK` con dos identidades de prueba: detectó snapshot pensionario ausente de una planilla histórica, mantuvo el bloqueo legal y negó la lectura de otra cuenta.
- El SQL final confirmó `anon` sin permiso de ejecución y `authenticated` con ejecución autorizada.
- La base presenta 1 planilla de noviembre de 2026 y cero snapshots pensionarios históricos; el resultado es informativo, no una autorización para calcular remuneraciones.

### Siguiente control
- Comparar el cuerpo `pg_get_functiondef` de la función real con su fuente histórica antes de una restauración.
- Mantener la función con `SECURITY INVOKER` y sujeto a RLS; no modificar grants sin QA.
- No aceptar el resultado `CORRECTO` de algunas categorías como validación de una boleta o planilla oficial.

Este archivo incorpora código histórico al control de versiones, no una nueva característica publicada.
