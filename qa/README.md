# Pruebas en navegador del Sprint 1

`e2e-sprint1.js` recorre en el navegador (Playwright) las 12 historias del Sprint 1:
invitar, consultar, cambiar el rol y retirar colaboradores; aceptar, rechazar, revocar
e historial de invitaciones; inicio de sesión, doble factor, recuperación y cierre de sesión.
Son 24 casos; además de cada pantalla, revisa en la base de datos el resultado.

**Úsalo solo contra un Supabase de pruebas**, porque crea invitaciones, cambia roles y
activa el doble factor.

Requisitos:
- La app corriendo (`npm run build && npm start` en `frontend/`) con `PASSWORD_RECOVERY_ENABLED=true`.
- Un SMTP de prueba que guarde los correos como archivos en `MAIL_DIR` (para HU011).
- Cuatro cuentas con correo confirmado y clave `BodegaSegura2026`:
  rosa@bodegasanjuan.pe (DUENO de una empresa), pedro@contadores.pe, ana@bodegasanjuan.pe y luis@revisores.pe.
- `npm i -D playwright && npx playwright install chromium`

```
BASE_URL=http://localhost:3000 SUPABASE_URL=... SUPABASE_ANON_KEY=... \
PG_URL=postgresql://... MAIL_DIR=/ruta/correos node qa/e2e-sprint1.js
```

Deja las capturas y `resultados.json` en `capturas-sprint1/` (o en `CAPTURAS`).

## Protección de ejecución

Por seguridad, el script **solo permite por defecto URLs locales** (`localhost`, `127.0.0.1`) para la aplicación, Supabase y PostgreSQL. No lo ejecutes contra producción: crea cuentas, modifica permisos y el segundo factor.

Solo para un **entorno remoto aislado de pruebas** verificado, puedes establecer `E2E_CONFIRMAR_BASE_DE_PRUEBAS=CONFIRMO` antes de ejecutarlo. Esta opción elimina el bloqueo local; no convierte por sí sola la base en un entorno seguro.

`CAPTURAS` debe señalar una subcarpeta del directorio de ejecución. El script elimina recursivamente esa carpeta antes de generar nuevas capturas, por lo que nunca debe ser un directorio con archivos ajenos.
