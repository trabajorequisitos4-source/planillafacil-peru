# Sincronización de SQL histórico aplicado (12/12/2026)

La rama principal antigua carecía de algunos archivos SQL de las mejoras de seguridad ejecutadas en Supabase entre el 29 y el 30 de noviembre de 2026. Este cambio recupera sus **fuentes**, pruebas y notas sin modificar directamente la base de datos.

## Incluido
- `db/changes/044_bloquear_generador_heredado_inseguro.sql`, test 026–030 y documentación: el generador legado no debe emitir planillas no verificadas ni cruzar datos entre usuarios.
- `db/changes/046_restricciones_integridad_snapshots.sql`, test 031–034 y documentación: restricciones de integridad en los snapshots pensionarios y comprobaciones de autorización.
- La existencia de estas migraciones en `supabase_migrations.schema_migrations` se debe verificar **antes de aplicar nada**. En el proyecto de trabajo las migraciones históricas `bloquear_generador_heredado_inseguro_20261130` y `restricciones_integridad_snapshots_demo_20261130` ya constan como aplicadas.

## No incluido deliberadamente
- `db/changes/043_auditoria_integridad_planilla_demo.sql` (PR #7): aún requiere evaluación independiente; no se asumió aplicado ni seguro.
- `db/changes/045_validacion_atomica_snapshots_demo.sql` (PR #10): prototipo no validado; no fusionar ni aplicar.
- No se cambió ninguna tasa previsional ni se habilitó un cálculo oficial.

## Uso de las pruebas
Los archivos SQL en `db/tests` que comienzan con `BEGIN;` y terminan en `ROLLBACK;` son ejercicios de regresión, pero deben revisarse individualmente antes de ejecutarse contra cualquier base con datos reales. Los tests de Storage podrían realizar cambios externos no cubiertos por el ROLLBACK de PostgreSQL, por lo que se deben ejecutar en una base de pruebas aislada.

## Integración con releases
No ejecutar archivos de `db/changes` automáticamente por aparecer en `main`. El despliegue del frontend no es una migración de base de datos. Mantener un inventario de versiones y pruebas de RLS antes de cada release.
