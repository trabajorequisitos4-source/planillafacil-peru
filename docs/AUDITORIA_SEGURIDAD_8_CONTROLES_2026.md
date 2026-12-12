# Auditoría de seguridad — 8 controles (29/11/2026, hora Perú)

**Estado:** revisión inicial + correcciones de aplicación propuestas. **NO es certificación ni habilita nómina real.**
**Fuente de código:** `feature/motor-pensionario-versionado`; propuesta de correcciones en `security/auditoria-8-controles-20261129`.
**Supabase:** proyecto PlanillaFacil (rmopmultnqrdyksyzthw). Consultas sin revelar tokens, contraseñas ni registros personales.

## Resumen verificable

- `public`: 40 tablas, todas con RLS habilitado. `app_private`: 1 tabla, RLS habilitado.
- 4 identidades en Auth; 1 empresa; 1 demo; 6 trabajadores ficticios; 2 planillas demo; 1 archivo Storage privado.
- `storage.buckets`: `sustentos-incidencias-demo` público=false, máximo 5 MiB, PDF/JPEG/PNG; políticas de SELECT/INSERT/DELETE restringidas.
- 28 RPC `SECURITY DEFINER` con `EXECUTE` para `authenticated`; 0 de estas para `anon`.
- Barrido estático de las 28 definiciones: las 28 referencian `auth.uid()` y comprobaciones de usuario/propiedad/rol; ninguna usa SQL dinámico `EXECUTE`; todas fijan `search_path=''`. **La presencia de un control no demuestra su corrección lógica.**
- Security Advisor informa: 28 advertencias de ejecutabilidad privilegiada, `btree_gist` en `public`, protección frente a contraseñas filtradas deshabilitada, 2 tablas con RLS sin políticas.
- Supabase organización en plan Free; protección nativa de contraseñas filtradas requiere plan compatible.
- `frontend/lib/supabase/client.ts`: solo `NEXT_PUBLIC_SUPABASE_URL` y clave `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`; ninguna `service_role` encontrada en los archivos de clientes inspeccionados. No se realizó una inspección exhaustiva de todos los commits.
- `frontend/proxy.ts` renueva cookies; páginas inspeccionadas usan `auth.getUser()`, servidor y RLS; validación de sueldo/fecha/campos en `frontend/app/demo/trabajadores/actions.ts`.
- El repo tiene `frontend/package-lock.json`; el pipeline incluía `npm ci`, lint y build.

## Tabla de tareas

| # | Acción | Estado | Evidencia / bloqueo |
|---|---|---|---|
| 1 | 28 RPC privilegiadas | **Barrido estático efectuado; revisión dinámica pendiente** | 28/28 con controles textuales; es necesario comprobar autorización por operación e invocador |
| 2 | Contraseñas filtradas | **Bloqueado por plan Free** | Configuración solo mediante Auth/dashboard en plan compatible; Security Advisor mantiene aviso |
| 3 | Aislamiento | **Parcial** | Políticas RLS por propietario; no existen 2 empresas; prueba SQL con usuario alternativo no sustituye 2 sesiones HTTP reales |
| 4 | Generadores legados | **Auditoría parcial, no modificados** | `generar_planilla_demo` y `generar_planilla_demo_con_pension`: autentican, validan demo, siguen expuestas como RPC; son educativas y NO aplican motor legal integrado |
| 5 | HTTP/cookies/HTTPS | **Código mejorado, producción sin verificar** | `frontend/next.config.ts` añade headers; Supabase SSR sincroniza cookies; falta URL desplegada, `curl -I` y test HSTS/HTTP→HTTPS |
| 6 | Rate limiting/alertas | **Monitor configurado, throttling pendiente** | Revisión diaria Security Advisor; Auth límites nativos por comprobar. No usar rate-limit en memoria para Vercel serverless |
| 7 | Secretos y dependencias | **Parcial** | Clave publicable correcta, `.gitignore`, lockfile; CI añadió `npm audit --omit=dev --audit-level=high`. Falta revisar historial Git y rotar claves SOLO si hay exposición confirmada |
| 8 | Archivos privados | **Configuración verificada, pruebas HTTP pendientes** | Bucket no público, 5 MiB, MIME; falta token inválido, otro usuario, signed URL vencida y probar archivo corrupto |

## 28 RPC a inspeccionar por categoría

**Administración y permisos:** `aprobar_version_laboral`, `es_aprobador_laboral`, `listar_tasas_laborales_pendientes`, `puede_operar_empresa`.

**Planillas y simulaciones:** `generar_planilla_demo`, `generar_planilla_demo_con_pension`, `configurar_pension_demo`, `configurar_perfil_laboral_demo`, `crear_ajuste_simulacion_demo`, `desactivar_ajuste_simulacion_demo`, `guardar_captura_escenario_demo`, `guardar_control_calidad_demo`.

**Asistencia y revisores:** `cambiar_estado_asistencia_demo`, `designar_revisor_incidencias_demo`, `listar_revision_incidencias_demo`, `programar_horario_demo`, `registrar_incidencia_asistencia_demo`, `responder_invitacion_revision_demo`, `revisar_incidencia_demo`.

**Normativa:** `invitar_validador_normativo_demo`, `listar_evidencias_normativas_demo`, `presentar_evidencia_normativa_demo`, `responder_validador_normativo_demo`, `revisar_evidencia_normativa_demo`.

**Storage y otros:** `auditar_enlace_sustento_demo`, `puede_leer_sustento_incidencia`, `registrar_sustento_incidencia_demo`, `iniciar_prueba_gratuita`.

## Cambios en esta rama

1. Cabeceras de protección: `X-Content-Type-Options`, `X-Frame-Options`, CSP restringida a `frame-ancestors`, `base-uri`, `object-src`, HSTS, `Referrer-Policy`, `Permissions-Policy`; se desactiva `experimental.agentFeedback`.
2. GitHub Actions ejecuta `npm audit --omit=dev --audit-level=high` además de `npm ci`, lint y build.
3. El PR sigue en borrador hasta comprobar CI y respuestas HTTP de una vista previa. **No fusionar sin verificación de despliegue.**

## Plan de pruebas exigibles para cierre

1. Crear 2 empresas ficticias y 2 usuarios autorizados en un entorno de QA, sin tocar clientes reales. Probar SELECT, INSERT, UPDATE y RPC cruzadas con JWT independientes. Repetir tras renovar y revocar sesión.
2. Probar RPC privilegiadas por rol: anónimo / dueño / otro dueño / revisor pendiente / revisor aceptado / admin; comprobar resultados y cambios auditablemente.
3. Asegurar que las funciones demo no formen parte de facturación, PLAME o nómina oficial. Migrar UI y dependencias antes de revocar RPC legadas.
4. Probar headers desde dominio Vercel y rutas de login/datos, HTTP→HTTPS, atributos Secure/SameSite/HttpOnly de cookies correspondientes, sin registrar tokens.
5. Verificar rate limits de Supabase Auth en Dashboard, alertas del proveedor y código de aplicación para cargas sensibles. Registrar umbrales y respuesta 429.
6. Ejecutar análisis `npm audit`, escaneo de secretos de todos los commits y eliminar dependencias innecesarias; rotar claves comprometidas solo tras confirmar incidente.
7. Probar Storage 401/403 con usuario ajeno, expiración de signed URLs, MIME falsificado, archivos malformados, carga de 5 MiB + 1 byte y permisos DELETE/UPDATE.
8. Volver a ejecutar Security Advisor; corregir incidencias según riesgo y documentar excepciones aceptadas.

## Referencias

- Supabase Security Advisor: https://supabase.com/dashboard/project/rmopmultnqrdyksyzthw/advisors/security
- Supabase Database Linter: https://supabase.com/docs/guides/database/database-linter
- Supabase Password Security: https://supabase.com/docs/guides/auth/password-security
- Supabase Storage Access Control: https://supabase.com/docs/guides/storage/security/access-control

**No se desactivaron funciones ni se alteraron datos de producción durante esta auditoría.**
