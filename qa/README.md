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
