// Sprint 1 completo en navegador (HU001–HU012) sobre el código real de PlanillaFácil.
// Requiere un Supabase de PRUEBAS (nunca producción): crea y modifica datos.
// Variables: BASE_URL (app Next.js), SUPABASE_URL, SUPABASE_ANON_KEY, PG_URL (psql al mismo Supabase),
//            MAIL_DIR (carpeta donde un servidor SMTP de prueba guarda los correos), CAPTURAS (carpeta de salida).
// Cuentas: rosa@bodegasanjuan.pe (DUENO de BODEGA SAN JUAN), pedro@contadores.pe, ana@bodegasanjuan.pe y
//          luis@revisores.pe, todas con correo confirmado y la clave BodegaSegura2026.
// Uso: node qa/e2e-sprint1.js
const { chromium } = require('playwright');
const fs = require('fs');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const path = require('path');

const B = process.env.BASE_URL || 'http://localhost:3000';
const SB = process.env.SUPABASE_URL || 'http://localhost:54321';
const ANON = process.env.SUPABASE_ANON_KEY || 'sb_publishable_local';
const MAIL = process.env.MAIL_DIR || '/tmp/sb/mail';
const CAP = process.env.CAPTURAS || 'capturas-sprint1';
const PG = process.env.PG_URL || 'postgresql://postgres@localhost:5433/pfsb2';
// Este test crea/cambia cuentas y roles. Por defecto solo se ejecuta contra
// servicios locales y NUNCA contra una BD de producción por accidente.
const loopback = (url) => ['localhost', '127.0.0.1', '::1'].includes(new URL(url).hostname);
if (![B, SB, PG].every(loopback) && process.env.E2E_CONFIRMAR_BASE_DE_PRUEBAS !== 'CONFIRMO') {
  throw new Error('E2E bloqueado: solo servicios locales. Para un entorno remoto AISLADO de pruebas, define E2E_CONFIRMAR_BASE_DE_PRUEBAS=CONFIRMO. No uses producción.');
}
// No aceptar borrado recursivo de carpetas arbitrarias desde CAPTURAS.
const carpeta = path.resolve(CAP);
if (!carpeta.startsWith(process.cwd() + path.sep)) {
  throw new Error('CAPTURAS debe apuntar a una subcarpeta del directorio de trabajo.');
}
fs.rmSync(CAP, { recursive: true, force: true });
fs.mkdirSync(CAP, { recursive: true });
const resultados = [];
const psql = (sql) => execFileSync('psql', ['--dbname', PG, '-At', '-v', 'ON_ERROR_STOP=1'], { input: sql }).toString().trim();

function totp(secreto) {
  const alf = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const c of secreto.replace(/=+$/, '').toUpperCase()) bits += alf.indexOf(c).toString(2).padStart(5, '0');
  const clave = Buffer.from(bits.match(/.{8}/g).map((x) => parseInt(x, 2)));
  const contador = Buffer.alloc(8);
  contador.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 1000 / 30)));
  const hm = crypto.createHmac('sha1', clave).update(contador).digest();
  const o = hm[hm.length - 1] & 0xf;
  return String(((hm.readUInt32BE(o) & 0x7fffffff) % 1e6)).padStart(6, '0');
}
async function enlaceCorreo(destino, desde) {
  for (let i = 0; i < 40; i++) {
    const nuevo = fs.readdirSync(MAIL).filter((f) => f.includes(destino) && parseFloat(f) > desde).sort().pop();
    if (nuevo) {
      const m = fs.readFileSync(`${MAIL}/${nuevo}`, 'utf8').match(/href="([^"]+\/verify[^"]+)"/);
      if (m) return m[1].replace(/&amp;/g, '&');
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('No llegó el correo para ' + destino);
}
const paginas = [];
async function caso(id, hu, descripcion, entrada, esperado, fn) {
  const t0 = Date.now();
  try {
    const obtenido = await fn();
    resultados.push({ id, hu, descripcion, entrada, esperado, obtenido: obtenido || 'Igual al esperado', ok: true, ms: Date.now() - t0 });
    console.log('OK  ', id, hu, descripcion, `(${Date.now() - t0} ms)`);
  } catch (e) {
    for (const pg of paginas) { try { await pg.screenshot({ path: `${CAP}/fallo-${id}-${paginas.indexOf(pg)}.png` }); } catch {} }
    resultados.push({ id, hu, descripcion, entrada, esperado, obtenido: e.message.split('\n')[0], ok: false, ms: Date.now() - t0 });
    console.log('FAIL', id, descripcion, '→', e.message.split('\n')[0]);
  }
}
const ver = (page, texto, ms = 10000) => page.getByText(texto, { exact: false }).first().waitFor({ timeout: ms });

(async () => {
  const browser = await chromium.launch();
  const nuevo = async () => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, locale: 'es-PE' });
    const page = await ctx.newPage();
    paginas.push(page);
    return { ctx, page };
  };
  const foto = (page, n, full = false) => page.screenshot({ path: `${CAP}/${n}.png`, fullPage: full });
  const CLAVE = 'BodegaSegura2026';
  const DUENO = 'rosa@bodegasanjuan.pe', PEDRO = 'pedro@contadores.pe', ANA = 'ana@bodegasanjuan.pe', LUIS = 'luis@revisores.pe';
  const login = async (page, email, clave) => {
    await page.goto(`${B}/login`);
    await page.locator('#correo:visible').fill(email);
    await page.locator('#clave:visible').fill(clave);
    await page.click('button[type=submit]');
  };
  const invitar = async (page, correo, rol) => {
    await page.goto(`${B}/empresa/invitaciones`);
    await page.locator('form select[name=rol]').first().selectOption(rol);
    await page.fill('input[name=correo]', correo);
    await page.getByRole('button', { name: 'Generar invitación segura' }).click();
    await ver(page, `Invitación creada para ${correo}`);
  };
  const estadoInv = (correo) => psql(`select estado from app_private.invitaciones_empresa where correo='${correo}' order by creado_en desc limit 1`);
  const rolDe = (correo) => psql(`select coalesce((select r.nombre from empresa_usuarios eu join roles r using(id_rol) join auth.users u on u.id=eu.id_usuario where u.email='${correo}'),'SIN MEMBRESÍA')`);

  const { ctx: cR, page: pr } = await nuevo();   // Rosa, dueña de la bodega
  const { ctx: cP, page: pp } = await nuevo();   // Pedro, contador
  const { ctx: cA, page: pa } = await nuevo();   // Ana, encargada de RR. HH.

  // ---------- RF003 Autenticación (inicio) ----------
  await pr.goto(`${B}/login`); await pr.waitForSelector('#correo');
  await foto(pr, '01-login');
  await caso('PF-01', 'HU009', 'Iniciar sesión con contraseña incorrecta', `${DUENO} / ClaveEquivocada1`, 'Mensaje genérico; no entra', async () => {
    await login(pr, DUENO, 'ClaveEquivocada1');
    await ver(pr, 'No se pudo iniciar sesión');
    await foto(pr, '02-login-error');
    if (!pr.url().includes('/login')) throw new Error('salió de /login');
  });
  await caso('PF-02', 'HU009', 'Iniciar sesión con datos correctos', `${DUENO} / clave correcta`, 'Entra al panel', async () => {
    await login(pr, DUENO, CLAVE);
    await pr.waitForURL('**/dashboard', { timeout: 15000 });
    await pr.waitForTimeout(800);
    await foto(pr, '03-panel');
  });

  // ---------- RF001 Gestión de usuarios de la empresa ----------
  await caso('PF-03', 'HU001', 'Invitar a un contador', `${PEDRO}, rol CONTADOR`, 'Enlace de un solo uso; invitación PENDIENTE', async () => {
    await invitar(pr, PEDRO, 'CONTADOR');
    await foto(pr, '04-invitacion-creada');
    if (estadoInv(PEDRO) !== 'PENDIENTE') throw new Error('estado ' + estadoInv(PEDRO));
    return 'Invitación PENDIENTE; se guarda solo el hash del enlace';
  });
  await caso('PF-04', 'HU001', 'Invitar a un correo que ya tiene invitación pendiente', `${PEDRO} otra vez`, 'Lo rechaza', async () => {
    await pr.goto(`${B}/empresa/invitaciones`);
    await pr.fill('input[name=correo]', PEDRO);
    await pr.getByRole('button', { name: 'Generar invitación segura' }).click();
    await ver(pr, 'Ya existe una invitación pendiente');
    return '«Ya existe una invitación pendiente o una membresía para ese correo»';
  });
  await invitar(pr, ANA, 'RRHH');
  await invitar(pr, LUIS, 'REVISOR');
  await caso('PF-05', 'HU002', 'Consultar invitaciones y colaboradores', 'Empresa BODEGA SAN JUAN', 'Lista las 3 invitaciones con su estado', async () => {
    await pr.goto(`${B}/empresa/invitaciones`);
    for (const c of [PEDRO, ANA, LUIS]) await ver(pr, c);
    await pr.getByText('Estado de invitaciones').scrollIntoViewIfNeeded();
    await foto(pr, '05-lista-invitaciones', true);
    return '3 invitaciones pendientes visibles solo para la dueña';
  });

  // ---------- RF002 Invitaciones y roles fijos ----------
  await caso('PF-06', 'HU008', 'Revocar una invitación pendiente', `Invitación de ${LUIS}`, 'Pasa a REVOCADA y ya no se puede aceptar', async () => {
    const fila = pr.locator('div.border-t', { hasText: LUIS });
    await fila.getByRole('button', { name: 'Revocar' }).click();
    await ver(pr, 'Invitación revocada correctamente');
    await foto(pr, '06-invitacion-revocada', true);
    if (estadoInv(LUIS) !== 'REVOCADA') throw new Error('estado ' + estadoInv(LUIS));
    return 'Estado REVOCADA';
  });
  await caso('PF-07', 'HU006', 'Ver mis invitaciones pendientes', `${PEDRO} inicia sesión`, 'Ve la invitación de BODEGA SAN JUAN como CONTADOR', async () => {
    await login(pp, PEDRO, CLAVE);
    await pp.waitForURL('**/dashboard', { timeout: 15000 });
    await pp.goto(`${B}/mis-invitaciones`);
    await ver(pp, 'BODEGA SAN JUAN');
    await ver(pp, 'CONTADOR');
    await foto(pp, '07-mis-invitaciones');
  });
  await caso('PF-08', 'HU005', 'Aceptar la invitación', 'Botón «Aceptar invitación»', 'Se crea la membresía con rol CONTADOR', async () => {
    await pp.getByRole('button', { name: 'Aceptar invitación' }).click();
    await pp.waitForURL('**/empresas**', { timeout: 15000 });
    await ver(pp, 'BODEGA SAN JUAN');
    await foto(pp, '08-invitacion-aceptada');
    if (rolDe(PEDRO) !== 'CONTADOR') throw new Error('rol ' + rolDe(PEDRO));
    return 'Membresía CONTADOR; invitación ACEPTADA';
  });
  await caso('PF-09', 'HU005', 'Reutilizar una invitación ya aceptada', 'Mismo usuario vuelve a la bandeja', 'Ya no aparece como pendiente', async () => {
    await pp.goto(`${B}/mis-invitaciones`);
    await ver(pp, 'No tienes invitaciones pendientes');
  });
  await caso('PF-10', 'HU007', 'Rechazar una invitación', `${ANA} rechaza`, 'Pasa a RECHAZADA sin crear membresía', async () => {
    await login(pa, ANA, CLAVE);
    await pa.waitForURL('**/dashboard', { timeout: 15000 });
    await pa.goto(`${B}/mis-invitaciones`);
    await ver(pa, 'BODEGA SAN JUAN');
    await pa.locator('summary', { hasText: 'Rechazar' }).click();
    await foto(pa, '09-rechazar-confirmacion');
    await pa.getByRole('button', { name: 'Confirmar rechazo' }).click();
    await ver(pa, 'Invitación rechazada');
    if (estadoInv(ANA) !== 'RECHAZADA') throw new Error('estado ' + estadoInv(ANA));
    if (rolDe(ANA) !== 'SIN MEMBRESÍA') throw new Error('se creó membresía');
    await foto(pa, '10-invitacion-rechazada');
    return 'Estado RECHAZADA; sin membresía';
  });
  await caso('PF-11', 'HU006', 'Consultar el historial de invitaciones', `${ANA}`, 'El historial muestra la invitación rechazada', async () => {
    await pa.goto(`${B}/mis-invitaciones`);
    const det = pa.locator('details', { hasText: /[Hh]istorial/ }).first();
    if (await det.count()) await det.locator('summary').first().click();
    await ver(pa, /[Rr]echazada/);
    await foto(pa, '11-historial');
  });

  // ---------- RF001: actualizar y eliminar ----------
  await caso('PF-12', 'HU003', 'Cambiar el rol de un colaborador', `${PEDRO}: CONTADOR → RRHH`, 'Rol actualizado y auditado', async () => {
    await pr.goto(`${B}/empresa/invitaciones`);
    await ver(pr, 'Colaboradores con acceso');
    await pr.locator('select[id^="rol-"]').first().selectOption('RRHH');
    await pr.locator('select[id^="rol-"]').first().scrollIntoViewIfNeeded();
    await foto(pr, '12-cambiar-rol', true);
    await pr.getByRole('button', { name: 'Cambiar rol' }).click();
    await ver(pr, 'Rol actualizado');
    await foto(pr, '13-rol-cambiado', true);
    const aud = psql(`select accion||':'||rol_anterior||'->'||rol_nuevo from app_private.auditoria_membresias_empresa order by fecha desc limit 1`);
    if (rolDe(PEDRO) !== 'RRHH' || aud !== 'CAMBIAR_ROL:CONTADOR->RRHH') throw new Error(rolDe(PEDRO) + ' ' + aud);
    return 'Rol RRHH; auditoría CAMBIAR_ROL CONTADOR→RRHH';
  });
  await caso('PF-13', 'HU003', 'Un colaborador intenta administrar la empresa', `${PEDRO} abre la administración`, 'No ve opciones de dueño', async () => {
    await pp.goto(`${B}/empresa/invitaciones`);
    await ver(pp, 'No tienes una empresa donde seas propietario');
    await foto(pp, '14-colaborador-sin-permiso');
  });
  await caso('PF-14', 'HU004', 'Retirar a un colaborador', `${PEDRO}`, 'Pierde el acceso; queda auditado', async () => {
    await pr.goto(`${B}/empresa/invitaciones`);
    await pr.locator('summary', { hasText: 'Retirar acceso' }).first().click();
    await pr.getByRole('button', { name: 'Sí, retirar acceso' }).scrollIntoViewIfNeeded();
    await foto(pr, '15-retirar-confirmacion', true);
    await pr.getByRole('button', { name: 'Sí, retirar acceso' }).click();
    await ver(pr, 'Colaborador retirado correctamente');
    if (rolDe(PEDRO) !== 'SIN MEMBRESÍA') throw new Error('sigue con ' + rolDe(PEDRO));
    const aud = psql(`select accion from app_private.auditoria_membresias_empresa order by fecha desc limit 1`);
    if (aud !== 'RETIRAR') throw new Error('auditoría ' + aud);
    await pp.goto(`${B}/empresas`);
    await pp.waitForTimeout(800);
    if ((await pp.locator('main').innerText()).includes('BODEGA SAN JUAN')) throw new Error('el retirado aún ve la empresa');
    return 'Sin membresía; auditoría RETIRAR; ya no ve la empresa';
  });

  // ---------- RF003: doble factor ----------
  let secreto = '';
  await caso('PF-15', 'HU010', 'Activar la verificación en dos pasos', 'App autenticadora (TOTP)', 'Factor verificado; mfa_activo = true', async () => {
    await pr.goto(`${B}/cuenta/seguridad`);
    await pr.getByRole('button', { name: /Activar verificación/ }).click();
    await pr.waitForSelector('img[alt^="Código QR"]');
    await pr.click('text=¿No puedes escanear el QR?');
    secreto = (await pr.locator('details code').innerText()).trim();
    await foto(pr, '16-mfa-qr');
    await pr.fill('#codigo', totp(secreto));
    await pr.getByRole('button', { name: 'Confirmar y activar' }).click();
    await ver(pr, 'Desde ahora te pediremos el código');
    await foto(pr, '17-mfa-activa');
    if (psql(`select mfa_activo from usuarios where email='${DUENO}'`) !== 't') throw new Error('mfa_activo no cambió');
  });
  await caso('PF-16', 'HU012', 'Cerrar sesión', 'Botón «Salir» del panel', 'Vuelve al login; las páginas protegidas piden sesión', async () => {
    await pr.goto(`${B}/dashboard`);
    await pr.getByRole('button', { name: 'Salir' }).click();
    await pr.waitForURL('**/login**', { timeout: 10000 });
    await pr.goto(`${B}/empresa/invitaciones`);
    await pr.waitForURL('**/login**', { timeout: 10000 });
  });
  await caso('PF-17', 'HU010', 'Iniciar sesión con doble factor: código incorrecto', 'Código 000000', 'Lo rechaza y no entra', async () => {
    await login(pr, DUENO, CLAVE);
    await pr.waitForURL('**/login/verificar**', { timeout: 15000 });
    await pr.goto(`${B}/empresa/invitaciones`);
    await pr.waitForURL('**/login/verificar**', { timeout: 10000 });
    await pr.fill('#codigo', totp(secreto) === '000000' ? '111111' : '000000');
    await pr.click('button[type=submit]');
    await ver(pr, 'Código incorrecto');
    await foto(pr, '18-mfa-codigo-incorrecto');
    return 'Pide el código; sin él no abre páginas protegidas';
  });
  await caso('PF-18', 'HU010', 'Iniciar sesión con doble factor: código correcto', 'Código de la app', 'Entra al panel (sesión AAL2)', async () => {
    await pr.fill('#codigo', totp(secreto));
    await foto(pr, '19-mfa-verificar');
    await pr.click('button[type=submit]');
    await pr.waitForURL('**/dashboard', { timeout: 15000 });
  });
  await caso('PF-19', 'HU010', 'La base de datos exige el segundo factor', 'Token solo con contraseña (AAL1)', 'La RLS no devuelve datos', async () => {
    const r = await fetch(`${SB}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: DUENO, password: CLAVE }) });
    const tok = (await r.json()).access_token;
    const q = await fetch(`${SB}/rest/v1/empresas?select=razon_social`, { headers: { apikey: ANON, Authorization: `Bearer ${tok}` } });
    const filas = await q.json();
    if (!Array.isArray(filas) || filas.length !== 0) throw new Error('devolvió ' + JSON.stringify(filas));
    return '0 filas con AAL1 (política RESTRICTIVE exigir_mfa_empresas)';
  });

  // ---------- RF003: recuperar contraseña ----------
  await caso('PF-20', 'HU011', 'Recuperar la contraseña por correo', `${PEDRO}`, 'Llega el enlace; crea la nueva clave', async () => {
    await cP.clearCookies();
    await pp.goto(`${B}/login`);
    await pp.waitForSelector('#correo');
    await pp.getByRole('link', { name: '¿Olvidaste tu contraseña?' }).click();
    await pp.waitForURL('**/recuperar', { timeout: 15000 });
    await ver(pp, 'te enviaremos un enlace');
    await pp.locator('#correo:visible').fill(PEDRO);
    const desde = Date.now() / 1000;
    await pp.click('button[type=submit]');
    await ver(pp, 'Si el correo está registrado');
    await foto(pp, '20-recuperar');
    await pp.goto(await enlaceCorreo(PEDRO, desde));
    await pp.waitForURL('**/restablecer', { timeout: 15000 });
    await pp.fill('#clave', 'NuevaClaveBodega2026'); await pp.fill('#confirmar', 'NuevaClaveBodega2026');
    await foto(pp, '21-restablecer');
    await pp.click('button[type=submit]');
    await ver(pp, 'Contraseña actualizada');
  });
  await caso('PF-21', 'HU011', 'La contraseña anterior deja de funcionar', 'Clave anterior y luego la nueva', 'Rechaza la anterior; acepta la nueva', async () => {
    await login(pp, PEDRO, CLAVE);
    await ver(pp, 'No se pudo iniciar sesión');
    await pp.locator('#clave:visible').fill('NuevaClaveBodega2026');
    await pp.click('button[type=submit]');
    await pp.waitForURL('**/dashboard', { timeout: 15000 });
  });
  await caso('PF-22', 'HU011', 'Contraseña nueva demasiado corta', 'corta123', 'Exige de 12 a 128 caracteres', async () => {
    await pp.goto(`${B}/restablecer`);
    await pp.fill('#clave', 'corta123'); await pp.fill('#confirmar', 'corta123');
    await pp.locator('#clave').evaluate((el) => el.removeAttribute('minlength'));
    await pp.locator('#confirmar').evaluate((el) => el.removeAttribute('minlength'));
    await pp.click('button[type=submit]');
    await ver(pp, 'entre 12 y 128 caracteres');
  });

  // ---------- Control de acceso ----------
  await caso('PF-23', 'Seguridad', 'Usuario anónimo llama a una función protegida', 'POST /rpc/listar_miembros_empresa sin sesión', 'Rechazado (sin permiso de ejecución)', async () => {
    const r = await fetch(`${SB}/rest/v1/rpc/listar_miembros_empresa`, { method: 'POST', headers: { apikey: ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_id_empresa: '7b7e0a1c-1111-4aaa-8bbb-000000000001' }) });
    if (r.status < 400) throw new Error('status ' + r.status);
    return `HTTP ${r.status}`;
  });
  await caso('PF-24', 'Seguridad', 'Enlace de correo hacia un sitio externo', '/auth/callback?next=https://malicioso.example', 'No redirige fuera de PlanillaFácil', async () => {
    const r = await pp.request.get(`${B}/auth/callback?code=x&next=https://malicioso.example`, { maxRedirects: 0 });
    const destino = r.headers()['location'] || '';
    if (destino.includes('malicioso')) throw new Error('redirigió a ' + destino);
    return `Redirige a ${new URL(destino, B).pathname}`;
  });

  await browser.close();
  fs.writeFileSync(`${CAP}/resultados.json`, JSON.stringify(resultados, null, 2));
  console.log(`\n${resultados.filter((r) => r.ok).length} de ${resultados.length} casos aprobados`);
})().catch((e) => { console.error(e); process.exit(1); });
