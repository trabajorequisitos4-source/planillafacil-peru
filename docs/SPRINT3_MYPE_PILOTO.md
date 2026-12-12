# PlanillaFácil Perú — Sprint 3, piloto MYPE (12/12/2026)

## Estado real

Las calculadoras de nómina, quinta categoría, pensiones, beneficios, liquidaciones y PDF de simulación están implementadas como **piloto**, no como módulo oficial de pago de planillas. Se ejecutan con entradas en céntimos y tasas explícitas o versiones aprobadas. El servicio de producción no dispone aún de datos de trabajadores empresariales reales ni parámetros MYPE completos aprobados.

**El piloto se encuentra desactivado por defecto en el servidor y además bloqueado permanentemente en Vercel Production.** Para habilitar sus páginas y Server Actions en un entorno aislado de pruebas, configurar `MYPE_PILOTO_ENABLED=true` solo después de revisar sus riesgos y siempre fuera de Production. Aunque la variable se active por error en Production, la ruta y la acción seguirán bloqueadas. Si la variable no existe o tiene cualquier otro valor, la ruta `/empresas/[id]/planillas` muestra un aviso de indisponibilidad, la Server Action rechaza cálculos y no aparece el enlace desde trabajadores.

**No configurar esa variable en Vercel Production.** Esta bandera es un mecanismo de publicación, no una autorización suficiente para operar planillas reales.

## Funciones implementadas y límites

- Nómina mensual completa para personas cuyo historial laboral cubre todo el mes y cuyo régimen efectivo se conoce; rechaza meses parciales, cambios de régimen intramensuales, cobertura especial y asistencia incompleta.
- Parámetros versionados **aprobados**, vigentes durante todo el mes y con fuente HTTPS; bloquea valores ausentes o ambiguos.
- Cálculos de ONP/AFP, salud declarada, horas extra, tardanzas, feriados y quinta con importes enteros en céntimos; **pendiente validación contable y fiscal de escenarios reales**.
- Simulador, lote, beneficios, liquidación y boleta PDF rotulada como documento **NO OFICIAL**.
- Borradores de entradas declaradas (propuesta SQL no aplicada a Supabase principal), con RLS, control MFA cuando el usuario lo configuró, auditoría de quién guardó y revisiones inmutables.
- Los reintentos de guardar exactamente la **misma última entrada** devuelven su revisión sin duplicarla. Guardados distintos crean una nueva revisión; un bloqueo transaccional evita que dos solicitudes paralelas reutilicen el mismo número.
- Las fechas de incidencias deben existir y pertenecer al **mismo año y mes** del cálculo. Se rechazan días fuera del calendario, otro año y duplicados.

## QA automatizada

`.github/workflows/mype-pilot-tests.yml` ejecuta:
1. Tests Node de cálculos puros y entradas inválidas, incluidas fechas, topes y el bloqueo de publicación en Production.
2. PostgreSQL 16 desechable: propuestas de tablas y parámetros (en estado PENDIENTE), RLS/roles/MFA, revisiones secuenciales e inmutables.
3. `db/tests/mype_piloto_concurrencia.sh`: 10 envíos paralelos idénticos producen **una** revisión; luego 10 envíos diferentes generan revisiones 2–11 sin pérdidas.

Los scripts de CI utilizan únicamente UUID y correos ficticios. No prueban el envío de correos ni el cierre contable de una nómina de producción.

## Pendiente antes de habilitar cálculo a usuarios

1. **Validación normativa peruana:** tasas aprobadas y casos completos de beneficios, cese, obligaciones y boletas con fuentes oficiales, vigencias y responsable; no inventar parámetros.
2. **Trazabilidad de datos:** reemplazar capturas manuales por asistencia, retenciones, feriados, licencias, gratificaciones y subsidios conciliados con registros del sistema.
3. **Borradores completos:** persistir resultado calculado como snapshot reproducible y controlar empresas, trabajadores, fechas y revisión de entrada; no permitir cambios de datos después de aprobar.
4. **Cierre y reportes:** flujo borrador → revisión → aprobación → cierre, reintentos y rollback seguro, reportes por trabajador y empresa; validación contable y cálculo por periodo.
5. **Seguridad integral:** restauración limpia de migraciones, E2E con dos empresas y roles, revocación de acceso, archivos privados, logs, Vercel protegido.
6. **Revisión humana:** contador responsable debe validar la normativa y una cuenta empresarial de pruebas debe recorrer el flujo en navegador antes de activar la bandera.

## Estado de Supabase y migraciones

`db/proposals/mype_borradores_inmutables.sql` y `db/proposals/mype_parametros_*.sql` son **propuestas**, no migraciones aprobadas. No se ejecutaron en Supabase principal. La base principal conserva sus datos históricos; este piloto se prueba solo en PostgreSQL desechable de GitHub Actions.

Referencias: [PR #22](https://github.com/trabajorequisitos4-source/planillafacil-peru/pull/22), [issue #27](https://github.com/trabajorequisitos4-source/planillafacil-peru/issues/27).

## Refuerzo de publicación y trazabilidad

- La bandera del piloto sólo habilita un Vercel Preview identificado o un entorno local con NODE_ENV=development. Un despliegue productivo sin VERCEL_ENV, o un entorno desconocido, queda bloqueado.
- El motor obtiene el valor y el identificador de la misma versión normativa seleccionada; no realiza una segunda búsqueda independiente. Rechaza valores nulos, booleanos y fuentes HTTPS malformadas. Esto no sustituye la aprobación de la fuente ni una revisión contable.
- Se agregan regresiones unitarias. No se modifican tasas, tablas ni datos de producción.
