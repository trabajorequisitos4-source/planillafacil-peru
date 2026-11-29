# PlanillaFácil Perú v2 — Auditoría inicial

Fecha: 2026-11-29

## Alcance
Repositorio: `trabajorequisitos4-source/planillafacil-peru`, rama
`feature/sprint1-seguridad`. Proyecto Supabase `PlanillaFacil`.
Revisión preliminar del repositorio y configuración de base de datos;
**no** sustituye una auditoría externa de producción.

## Comprobaciones realizadas
- 13 tablas públicas con RLS activado (la existencia de RLS no demuestra que todas las políticas sean correctas).
- Acceso a `demo_trabajadores`, `demo_planillas` y su detalle limitado al propietario mediante políticas SELECT.
- Acciones servidor de demo verifican el usuario y llaman funciones RPC que revisan la vigencia.
- Se revocó EXECUTE a PUBLIC, anon y authenticated para `public.crear_perfil_usuario()`; se comprobó que su trigger sigue registrado.

## Advertencias pendientes
- La tabla `solicitudes_verificacion_empresa` tiene RLS sin políticas: actualmente deniega el acceso directo del usuario.
- El linter detecta funciones SECURITY DEFINER expuestas a authenticated. Revisar privilegios, argumentos, controles internos y autorización.
- La extensión `btree_gist` reside en el esquema public.
- La protección de contraseñas filtradas está desactivada.
- No existen migraciones de la base de datos en el repositorio.
- No se han ejecutado pruebas automáticas de integración de sesiones ni pruebas de compilación desde este conector.

## Cambio propuesto en esta rama
- Añadir el Proxy de Next.js 16 para renovar cookies de Supabase SSR antes de renderizar páginas.
- Asegurar que cookies de respuesta y cabeceras de cache se transmitan al navegador.

## Pruebas manuales de aceptación
1. `cd frontend && npm run lint && npm run build`
2. Iniciar sesión, abrir `/dashboard`, `/demo/trabajadores` y `/demo/planillas`.
3. Recargar y navegar entre páginas; confirmar que la sesión se conserva.
4. Cerrar sesión y confirmar redirección a `/login`.
5. Intentar abrir `/dashboard` sin sesión; confirmar la redirección.
6. Validar funcionamiento real de renovación de token tras expiración en entorno de pruebas.

## Referencias
- https://supabase.com/docs/guides/auth/server-side/creating-a-client?queryGroups=framework&framework=nextjs
- https://supabase.com/docs/guides/database/database-linter
