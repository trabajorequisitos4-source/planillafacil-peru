# PlanillaFácil Perú

Plataforma web en desarrollo para la administración de pequeñas empresas y simulaciones educativas de planillas peruanas. **No está autorizada para emitir boletas oficiales, liquidar nóminas reales ni efectuar pagos o declaraciones tributarias.**

## Estado de las ramas

- `main`: código base de Sprints 1 y 2, demostraciones y seguridad, sujeto a pruebas de integración.
- `feature/sprint3-mype-piloto`: motor MYPE **piloto**, separado de la rama estable. Sus propuestas SQL no se ejecutan automáticamente.
- Pull requests abiertos y documentación de cada sprint: [GitHub → Pull requests](https://github.com/trabajorequisitos4-source/planillafacil-peru/pulls).

La existencia de una pantalla no confirma que una migración esté aplicada ni que un flujo haya sido probado en un navegador real.

## Qué contiene

- Next.js 16, React 19 y TypeScript en `frontend/`.
- Supabase Auth con sesiones SSR; verificación en dos pasos opcional y controles por rol.
- Gestión empresarial y de trabajadores con condiciones laborales versionadas.
- Invitaciones internas (sin dependencia de SMTP), roles, aceptación/rechazo y auditoría de membresías.
- Entorno **demo** con trabajadores ficticios, asistencia, incidencias, pensiones, cálculos referenciales y reportes.
- SQL versionado en `db/changes/`, pruebas en `db/tests/`, procedimientos y reportes en `docs/`.
- GitHub Actions para revisar secretos, dependencias, ESLint y compilación.

## Ejecutar el frontend

Instala Node.js 22 y usa la raíz `frontend/`:

```bash
cd frontend
npm ci
npm run lint
npm run build
npm run dev
```

Configura estas variables en un archivo **local no versionado** (`.env.local`) o en las variables del proveedor de despliegue:

```text
NEXT_PUBLIC_SUPABASE_URL=URL_PUBLICA_DE_TU_PROYECTO
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=CLAVE_PUBLICABLE
```

`INVITED_SIGNUP_ENABLED=true` y `PASSWORD_RECOVERY_ENABLED=true` solo deben activarse cuando funcione la verificación por correo. **Nunca añadas a Git una clave de service role, secreto de SMTP ni archivo .env real.**

## Base de datos y seguridad

Antes de aplicar archivos de `db/changes/` contra una base ya existente:

1. Compara tablas, funciones, restricciones y RLS actuales con el SQL versionado.
2. Compara el historial real de `supabase_migrations.schema_migrations`. Algunas migraciones se ejecutaron originalmente mediante SQL directo, por lo que una ausencia en el historial **no** significa que su estructura no exista.
3. Trabaja primero en una base aislada restaurada de un respaldo validado; no ejecutes otra vez `CREATE TABLE`, `ALTER TABLE` ni `DROP` sin ensayo.
4. Ejecuta pruebas de RLS con identidades de dos empresas y conserva snapshots/backups antes de cualquier migración de datos.

Las claves privadas se gestionan exclusivamente en Supabase/Vercel, nunca desde el cliente ni en el repositorio.

## Límites actuales

- Sin SMTP transaccional verificado, el registro de cuentas nuevas y recuperación de contraseña están pausados en la UI.
- El cálculo de nóminas MYPE del Sprint 3 es un **borrador**, no una planilla cerrada ni un comprobante válido.
- Falta certificar parámetros legales, el ciclo mensual completo y los casos laborales especiales.
- Falta una suite e2e autenticada en el entorno final, además de las pruebas de CI y de PostgreSQL aislado.
- La aplicación puede requerir acceso a Vercel Authentication por la protección actual de los despliegues.

Consulta [Estado y próximas prioridades](docs/ESTADO_INTEGRACION_Y_PENDIENTES_20261212.md).

## Flujo de trabajo recomendado

1. Crear cambios en una rama; incorporar pruebas y documentación.
2. Revisar PR hacia `main`, ejecutar todos los checks y validar en Preview.
3. Aplicar migraciones solo desde un procedimiento aprobado, probado y con respaldo.
4. Publicar en Vercel una versión identificada por commit; validar login, permisos, RLS y rutas de la misma versión.
5. Mantener la nómina oficial **bloqueada** hasta completar la validación contable/legal e integración real.

Este proyecto se desarrolla con fines académicos y de prototipado.
