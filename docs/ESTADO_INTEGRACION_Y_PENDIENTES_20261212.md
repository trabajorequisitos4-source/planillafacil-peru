# PlanillaFácil Perú — Integración y ruta crítica (12 de diciembre de 2026)

## Decisión de publicación

**Apto para integrar código base en main (después de CI):** Sprints 1 y 2, gestión de usuarios, sesiones, 2FA, invitaciones internas, administración empresarial, trabajadores e historial, demostración, controles RLS/documentales y UI. La integración en Git NO representa autorización para procesar nóminas reales.

**Mantener en rama piloto:** `feature/sprint3-mype-piloto`, sus calculadoras referenciales y propuestas en `db/proposals/`. La UI del piloto es únicamente de simulación y debe mostrar etiquetas explícitas.

## Estado observado antes de integrar

- Proyecto Supabase `rmopmultnqrdyksyzthw` se encontraba `ACTIVE_HEALTHY` el 12/12/2026.
- Datos conservados: 27 trabajadores ficticios de demostración, 2 membresías empresariales y 2 planillas demo.
- Tablas `trabajadores` e `historial_laboral` **existen**; `mype_periodos_piloto` **no existe**.
- La migración correctiva del registro de empresas (SQL 058) se aplicó a Supabase el 12/12/2026 con el nombre `sprint2_corrige_registrar_empresa_generated_ruc_20261212`: corrige el error 428C9 de la columna generada `ultimo_digito_ruc`. El QA reversible `db/tests/047` y `048` se volvió a ejecutar con éxito en la base real.
- El historial de migraciones de Supabase todavía no enumera los SQL 054–057 pese a existir estructuras y funciones correspondientes. **No reinterpretar ausencia como falta de esquema.** Requiere comparar definiciones y establecer un baseline antes de aplicar scripts antiguos.
- El servicio SMTP personalizado está desactivado por decisión del propietario. La bandeja de invitaciones internas no necesita SMTP para cuentas confirmadas existentes.
- La versión de producción actual fue emitida desde una rama de desarrollo, por lo que hay que alinear branch-to-deployment tras validar un release.
- Vercel tiene protección de despliegue habilitada; las URL Preview pueden solicitar acceso de miembro.

## Controles antes del próximo release

1. Compilación `npm run build`, `npm run lint`, `npm audit --omit=dev --audit-level=high` y escaneo de secretos en GitHub Actions.
2. RLS: dueño A no accede ni modifica datos de B. REVISOR no ve trabajadores/sueldos. RRHH no aprueba parámetros normativos sin autorización.
3. Auth: login/logout, invitaciones destinatario-only, caducidad, rechazo/revocación, retirar acceso, 2FA y recuperación desactivada sin email.
4. Registro demo: comprobar unicidad concurrente en base; no confiar solo en deshabilitar botón.
5. Migraciones: comparar `pg_proc`, `pg_constraint`, `pg_policies` y estructura actual con el SQL de `db/changes/`. Conservar respaldo y plan de rollback.
6. Certificar configuración final de Vercel: dominio, rama de producción, deployment protection, URLs Auth y variables.
7. Finalizar documentación de instalación, guía de usuario y matriz de pruebas de SENATI.

## Sprint 3: tareas obligatorias antes de activar

- Completar datos laborales de entrada: días parciales, ausencias, licencias/subsidios, feriados, EPS/SIS, cambios de contrato y regímenes heredados.
- Autoridad normativa: revisar parámetros (RMV, UIT, SBS/AFP, ONP, EsSalud, quinta, feriados) contra fuentes oficiales vigentes **y registrar aprobación por un responsable**.
- Integrar conceptos con historiales auditados: no capturar retenciones e incidencias como valores libres sin reconciliarlos con los registros del trabajador.
- Persistir entradas y resultados calculados inmutables, con idempotencia por empresa/trabajador/periodo y control de concurrencia, antes de un cierre mensual.
- Completar CTS, gratificación, vacaciones y liquidaciones reales de cada régimen y casos de cese.
- Crear boletas reglamentarias y exportaciones verificables; el PDF ficticio actual carece de validez oficial.
- Pruebas e2e en Supabase aislado y luego en entorno final de pruebas, escenarios de prueba con contador, revisión de seguridad y carga.

## Riesgos conocidos

- Funciones `SECURITY DEFINER` expuestas a authenticated requieren revisión caso por caso; los *advisors* no prueban por sí solos una vulnerabilidad.
- La función de registro demo tiene ahora una propuesta de guardia adicional que no debe aplicarse sin comparar la definición real del trigger y los datos históricos.
- CI detectó falso positivo en una contraseña ficticia de PostgreSQL de pruebas; la exclusión debe restringirse **a la línea literal específica**, nunca deshabilitar el escaneo del historial.
- Cambios de producción no deben crear ni aprobar datos contables por sorpresa.

## Estado de fin de tarea

- Código base de Sprints 1 y 2 se consolida en rama release y PR hacia main.
- No se fuerza la rama principal ni se borra historia de cambios.
- Se mantiene separada la rama piloto; la base real no recibe propuestas SQL sin pruebas.
- Cualquier operación laboral con consecuencias legales se trata como pendiente hasta validación.

## Reparación de registro demo

- La migración externa `demo_registro_guard` está aplicada en Supabase desde el 05/12/2026: se verificaron columna, trigger e índice únicos, sin reejecutarlos.
- El frontend estable incorpora `useFormStatus`, validación de fecha/importe, advertencia de ficha duplicada y pruebas unitarias (con CI).
- Se preservaron las 26 fichas antiguas que preceden a la nueva protección: no son necesariamente duplicados y no se eliminaron. Resolver duplicados reales requiere inspección y decisión explícita del dueño.
