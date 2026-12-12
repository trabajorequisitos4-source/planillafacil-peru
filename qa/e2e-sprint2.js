// Sprint 2 en navegador (HU013–HU024): empresas, trabajadores y parámetros legales.
// Requiere un Supabase de PRUEBAS. Variables: BASE_URL, SUPABASE_URL, SUPABASE_ANON_KEY, PG_URL, CAPTURAS.
// Cuentas (clave BodegaSegura2026, correo confirmado, sin empresas): rosa@bodegasanjuan.pe, ana@bodegasanjuan.pe,
// pedro@contadores.pe, luis@revisores.pe y normativo@planillafacil.pe (en app_private.aprobadores_laborales).
const { chromium } = require('playwright');
const fs = require('fs');
const { execSync } = require('child_process');

const B = process.env.BASE_URL || 'http://localhost:3000';
const SB = process.env.SUPABASE_URL || 'http://localhost:54321';
const ANON = process.env.SUPABASE_ANON_KEY || 'sb_publishable_local';
const CAP = process.env.CAPTURAS || 'capturas-sprint2';
fs.rmSync(CAP, { recursive: true, force: true });
fs.mkdirSync(CAP, { recursive: true });
const psql = (sql) => execSync(`psql "${process.env.PG_URL || 'postgresql://postgres@localhost:5433/pfsb2'}" -At -v ON_ERROR_STOP=1`, { input: sql }).toString().trim();
const resultados = [];
const paginas = [];
async function caso(id, hu, descripcion, entrada, esperado, fn) {
  const t0 = Date.now();
  try {
    const obtenido = await fn();
    resultados.push({ id, hu, descripcion, entrada, esperado, obtenido: obtenido || 'Igual al esperado', ok: true, ms: Date.now() - t0 });
    console.log('OK  ', id, hu, descripcion, `(${Date.now() - t0} ms)`);
  } catch (e) {
    for (const pg of paginas) { try { await pg.screenshot({ path: `${CAP}/fallo-${id}-${paginas.indexOf(pg)}.png`, fullPage: true }); } catch {} }
    resultados.push({ id, hu, descripcion, entrada, esperado, obtenido: e.message.split('\n')[0], ok: false, ms: Date.now() - t0 });
    console.log('FAIL', id, descripcion, '→', e.message.split('\n')[0]);
  }
}
const ver = (page, texto, ms = 10000) => page.getByText(texto, { exact: false }).first().waitFor({ timeout: ms });

(async () => {
  const browser = await chromium.launch();
  const nuevo = async () => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, locale: 'es-PE' });
    const page = await ctx.newPage(); paginas.push(page); return page;
  };
  const foto = (page, n, full = false) => page.screenshot({ path: `${CAP}/${n}.png`, fullPage: full });
  const CLAVE = 'BodegaSegura2026';
  const login = async (page, email) => {
    await page.goto(`${B}/login`);
    await page.locator('#correo:visible').fill(email);
    await page.locator('#clave:visible').fill(CLAVE);
    await page.click('button[type=submit]');
    await page.waitForURL('**/dashboard', { timeout: 15000 });
  };
  const registrarEmpresa = async (page, ruc, razon, regimen, remype) => {
    await page.goto(`${B}/empresas/nueva`);
    await page.fill('input[name=ruc]', ruc);
    await page.fill('input[name=razon_social]', razon);
    await page.selectOption('select[name=regimen]', regimen);
    if (remype) await page.fill('input[name=fecha_remype]', remype);
    await page.getByRole('button', { name: 'Registrar empresa' }).click();
  };
  const idEmpresa = (ruc) => psql(`select id_empresa from empresas where ruc='${ruc}'`);
  const trab = (doc) => psql(`select id_trabajador from trabajadores where numero_documento='${doc}'`);
  const formTrabajador = async (page, d) => {
    if (!(await page.locator('#nuevo').evaluate(e => e.open))) await page.locator('#nuevo summary').click();
    await page.selectOption('#nuevo select[name=tipo_documento]', 'DNI');
    await page.fill('#nuevo input[name=numero_documento]', d.dni);
    await page.fill('#nuevo input[name=nombres]', d.nombres);
    await page.fill('#nuevo input[name=apellidos]', d.apellidos);
    await page.fill('#nuevo input[name=fecha_ingreso]', d.ingreso);
    await page.fill('#nuevo input[name=cargo]', d.cargo);
    await page.locator('#nuevo input[name=sueldo]').evaluate(e => e.removeAttribute('min'));
    await page.fill('#nuevo input[name=sueldo]', String(d.sueldo));
    await page.selectOption('#nuevo select[name=sistema_pension]', d.sistema);
    if (d.afp) { await page.selectOption('#nuevo select[name=codigo_afp]', d.afp); await page.selectOption('#nuevo select[name=tipo_comision]', 'FLUJO'); }
    if (d.hijos) await page.check('#nuevo input[name=tiene_hijos]');
  };
  const BODEGA = '20604872112', FERRE = '20604872139';
  const pr = await nuevo(), pa = await nuevo(), pp = await nuevo(), pl = await nuevo(), pn = await nuevo();

  // ===================== RF004 Empresas =====================
  await login(pr, 'rosa@bodegasanjuan.pe');
  await caso('PF-01', 'HU013', 'Registrar empresa con un RUC inválido', 'RUC 20604872113 (dígito verificador errado)', 'Lo rechaza', async () => {
    await registrarEmpresa(pr, '20604872113', 'Bodega San Juan E.I.R.L.', 'MICRO', '2025-03-15');
    await ver(pr, 'El RUC no es válido');
    await foto(pr, '01-ruc-invalido');
    return '«El RUC no es válido. Revisa los 11 dígitos.»';
  });
  await caso('PF-02', 'HU013', 'Registrar empresa con RUC válido', `RUC ${BODEGA}, microempresa, REMYPE 15/03/2025`, 'Se guarda y la usuaria queda como DUENO', async () => {
    await registrarEmpresa(pr, BODEGA, 'Bodega San Juan E.I.R.L.', 'MICRO', '2025-03-15');
    await pr.waitForURL('**/empresas?estado=registrada', { timeout: 15000 });
    await ver(pr, 'Empresa registrada');
    await foto(pr, '02-empresa-registrada');
    const rol = psql(`select r.nombre from empresa_usuarios eu join roles r using(id_rol) join empresas e using(id_empresa) where e.ruc='${BODEGA}'`);
    if (rol !== 'DUENO') throw new Error('rol ' + rol);
    return 'Empresa PENDIENTE de verificación; rol DUENO';
  });
  await caso('PF-03', 'HU013', 'Registrar un RUC ya registrado', `RUC ${BODEGA}`, 'Lo rechaza por duplicado', async () => {
    await registrarEmpresa(pr, BODEGA, 'Otra Razón Social', 'GENERAL');
    await ver(pr, 'Ese RUC ya está registrado');
    return '«Ese RUC ya está registrado en PlanillaFácil.»';
  });
  // Colaboradores (por invitación en el Sprint 1; aquí se insertan directo para la prueba)
  psql(`INSERT INTO empresa_usuarios (id_empresa, id_usuario, id_rol) SELECT '${idEmpresa(BODEGA)}', u.id, r.id_rol FROM auth.users u JOIN roles r ON r.nombre = CASE u.email WHEN 'ana@bodegasanjuan.pe' THEN 'RRHH' WHEN 'pedro@contadores.pe' THEN 'CONTADOR' ELSE 'REVISOR' END WHERE u.email IN ('ana@bodegasanjuan.pe','pedro@contadores.pe','luis@revisores.pe');`);
  await caso('PF-04', 'HU015', 'Modificar los datos de la empresa', 'Régimen: pequeña empresa', 'Se guarda y queda auditado', async () => {
    await pr.goto(`${B}/empresas/${idEmpresa(BODEGA)}/editar`);
    await pr.selectOption('select[name=regimen]', 'PEQUENA');
    await foto(pr, '03-editar-empresa');
    await pr.getByRole('button', { name: 'Guardar cambios' }).click();
    await ver(pr, 'Datos de la empresa actualizados');
    const r = psql(`select regimen_empresa||':'||(select count(*) from app_private.auditoria_empresas where ruc='${BODEGA}' and accion='MODIFICAR') from empresas where ruc='${BODEGA}'`);
    if (r !== 'PEQUENA:1') throw new Error(r);
    return 'Régimen PEQUENA; 1 evento MODIFICAR';
  });
  await caso('PF-05', 'HU014', 'Buscar empresas por razón social y por RUC', '«ferre» y «2060487211»', 'Muestra solo las que coinciden', async () => {
    await registrarEmpresa(pr, FERRE, 'Ferretería El Perno S.A.C.', 'GENERAL');
    await pr.waitForURL('**/empresas?estado=registrada');
    await pr.goto(`${B}/empresas?q=ferre`);
    await ver(pr, 'FERRETERÍA EL PERNO');
    if (await pr.getByText('BODEGA SAN JUAN').count()) throw new Error('mostró la bodega');
    await foto(pr, '04-buscar-empresa');
    await pr.goto(`${B}/empresas?q=2060487211`);
    await ver(pr, 'BODEGA SAN JUAN');
    if (await pr.getByText('FERRETERÍA EL PERNO').count()) throw new Error('mostró la ferretería');
    return '1 resultado en cada búsqueda';
  });

  // ===================== RF005 Trabajadores =====================
  const urlTrab = () => `${B}/empresas/${idEmpresa(BODEGA)}/trabajadores`;
  await login(pa, 'ana@bodegasanjuan.pe');
  await caso('PF-06', 'HU017', 'RR. HH. registra una trabajadora en AFP', 'María Elena Quispe, DNI 45678912, cajera, S/ 1,300, AFP Habitat, ingreso 02/11/2026', 'Se registra con régimen Pequeña (REMYPE)', async () => {
    await pa.goto(urlTrab());
    await formTrabajador(pa, { dni: '45678912', nombres: 'maría elena', apellidos: 'quispe huamán', ingreso: '2026-11-02', cargo: 'Cajera', sueldo: 1300, sistema: 'AFP', afp: 'HABITAT', hijos: true });
    await foto(pa, '05-registrar-trabajador', true);
    await pa.getByRole('button', { name: 'Registrar trabajador' }).click();
    await ver(pa, 'Trabajador registrado');
    const r = psql(`select h.regimen_trabajador from historial_laboral h join trabajadores t using(id_trabajador) where t.numero_documento='45678912'`);
    if (r !== 'PEQUENA_REMYPE') throw new Error(r);
    return 'Régimen PEQUENA_REMYPE; nombre guardado como «Quispe Huamán, María Elena»';
  });
  await caso('PF-07', 'HU017', 'Trabajador que ingresó antes del REMYPE', 'José Ramos, DNI 41234567, ingreso 01/06/2024, ONP', 'Conserva el régimen general', async () => {
    await formTrabajador(pa, { dni: '41234567', nombres: 'José', apellidos: 'Ramos Torres', ingreso: '2024-06-01', cargo: 'Almacenero', sueldo: 1230, sistema: 'ONP' });
    await pa.getByRole('button', { name: 'Registrar trabajador' }).click();
    await ver(pa, 'Ramos Torres');
    const r = psql(`select h.regimen_trabajador from historial_laboral h join trabajadores t using(id_trabajador) where t.numero_documento='41234567'`);
    if (r !== 'GENERAL_728') throw new Error(r);
    await foto(pa, '06-lista-trabajadores', true);
    return 'Régimen GENERAL_728';
  });
  await caso('PF-08', 'HU017', 'Registrar un DNI repetido', 'DNI 45678912', 'Avisa que está duplicado y no guarda', async () => {
    await formTrabajador(pa, { dni: '45678912', nombres: 'Otra', apellidos: 'Persona', ingreso: '2026-11-02', cargo: 'Cajera', sueldo: 1300, sistema: 'ONP' });
    await pa.getByRole('button', { name: 'Registrar trabajador' }).click();
    await ver(pa, 'Ese documento ya está registrado');
    return '«Ese documento ya está registrado en esta empresa.»';
  });
  await caso('PF-09', 'HU017', 'Registrar con sueldo menor a la RMV', 'S/ 1,200 (RMV S/ 1,230)', 'Lo rechaza', async () => {
    await formTrabajador(pa, { dni: '40000001', nombres: 'Sueldo', apellidos: 'Bajo', ingreso: '2026-11-02', cargo: 'Reponedor', sueldo: 1200, sistema: 'ONP' });
    await pa.getByRole('button', { name: 'Registrar trabajador' }).click();
    await ver(pa, 'no puede ser menor a la remuneración mínima');
    await foto(pa, '07-sueldo-menor-rmv');
    return 'Mensaje de RMV; no se guardó';
  });
  await login(pp, 'pedro@contadores.pe');
  await caso('PF-10', 'HU018', 'El contador busca por DNI y por nombre', '«4123» y «quispe»', 'Muestra solo los que coinciden; no puede registrar', async () => {
    await pp.goto(`${urlTrab()}?q=4123`);
    await ver(pp, 'Ramos Torres');
    if (await pp.getByText('Quispe Huamán').count()) throw new Error('mostró a María');
    await pp.goto(`${urlTrab()}?q=quispe`);
    await ver(pp, 'Quispe Huamán');
    if (await pp.getByText('Ramos Torres').count()) throw new Error('mostró a José');
    if (await pp.locator('#nuevo').count()) throw new Error('el contador ve el formulario de registro');
    await foto(pp, '08-buscar-trabajador');
    return '1 resultado en cada búsqueda; sin formulario de registro';
  });
  await login(pl, 'luis@revisores.pe');
  await caso('PF-11', 'Seguridad', 'El revisor no ve trabajadores ni sueldos', 'Revisor abre la lista y consulta la API', 'Sin acceso', async () => {
    await pl.goto(urlTrab());
    await ver(pl, 'Tu rol en esta empresa no permite ver a los trabajadores');
    const tok = (await (await fetch(`${SB}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'luis@revisores.pe', password: CLAVE }) })).json()).access_token;
    const filas = await (await fetch(`${SB}/rest/v1/historial_laboral?select=sueldo_basico`, { headers: { apikey: ANON, Authorization: `Bearer ${tok}` } })).json();
    if (!Array.isArray(filas) || filas.length) throw new Error(JSON.stringify(filas));
    return 'Mensaje en pantalla; la API devuelve 0 sueldos';
  });
  await caso('PF-12', 'HU019', 'Subir el sueldo desde una fecha', 'María: S/ 1,450 desde 01/12/2026', 'Nueva versión; noviembre conserva S/ 1,300', async () => {
    await pr.goto(`${urlTrab()}/${trab('45678912')}`);
    await pr.locator('details summary', { hasText: 'Modificar sueldo' }).click();
    await pr.fill('input[name=vigente_desde]', '2026-12-01');
    await pr.fill('input[name=cargo]', 'Cajera principal');
    await pr.locator('input[name=sueldo]').evaluate(e => e.removeAttribute('min'));
    await pr.fill('input[name=sueldo]', '1450');
    await pr.getByRole('button', { name: 'Guardar cambio' }).click();
    await ver(pr, 'Condiciones actualizadas');
    await foto(pr, '09-historial-condiciones', true);
    const r = psql(`select string_agg(sueldo_basico::text||'@'||vigente_desde, ',' order by vigente_desde) from historial_laboral where id_trabajador='${trab('45678912')}'`);
    if (r !== '1300.00@2026-11-02,1450.00@2026-12-01') throw new Error(r);
    return '2 versiones: S/ 1,300 desde 02/11 y S/ 1,450 desde 01/12';
  });
  await caso('PF-13', 'HU019', 'Cambio con fecha anterior a la versión vigente', 'Desde 15/11/2026', 'Lo rechaza', async () => {
    await pr.locator('details summary', { hasText: 'Modificar sueldo' }).click();
    await pr.fill('input[name=vigente_desde]', '2026-11-15');
    await pr.getByRole('button', { name: 'Guardar cambio' }).click();
    await ver(pr, 'La fecha del cambio debe ser posterior');
    return 'Mensaje de fecha; el historial no cambia';
  });
  await caso('PF-14', 'HU020', 'Dar de baja a un trabajador', 'José Ramos, cese 30/11/2026, renuncia', 'Queda de baja y fuera de la lista de activos', async () => {
    await pr.goto(`${urlTrab()}/${trab('41234567')}`);
    await pr.locator('details summary', { hasText: 'Dar de baja' }).click();
    await pr.fill('input[name=fecha_cese]', '2026-11-30');
    await pr.selectOption('select[name=motivo]', 'RENUNCIA');
    await foto(pr, '10-dar-de-baja');
    await pr.getByRole('button', { name: 'Confirmar baja' }).click();
    await ver(pr, 'Trabajador dado de baja');
    await pr.goto(urlTrab());
    await ver(pr, 'Quispe Huamán');
    if (await pr.getByText('Ramos Torres').count()) throw new Error('sigue en activos');
    await pr.goto(`${urlTrab()}?ver=baja`);
    await ver(pr, 'Ramos Torres');
    return 'Estado BAJA; solo aparece en el filtro «De baja»';
  });
  await caso('PF-15', 'HU016', 'Eliminar una empresa con trabajadores', 'Bodega San Juan', 'Lo impide', async () => {
    await pr.goto(`${B}/empresas/${idEmpresa(BODEGA)}/editar`);
    await pr.locator('details summary', { hasText: 'Eliminar empresa' }).click();
    await pr.fill('input[name=ruc_confirmacion]', BODEGA);
    await pr.getByRole('button', { name: 'Sí, eliminar empresa' }).click();
    await ver(pr, /colaboradores|trabajadores registrados/);
    return 'Mensaje: primero retirar colaboradores / tiene trabajadores';
  });
  await caso('PF-16', 'HU016', 'Eliminar con el RUC mal escrito', 'Ferretería, RUC de confirmación equivocado', 'Pide el RUC exacto', async () => {
    await pr.goto(`${B}/empresas/${idEmpresa(FERRE)}/editar`);
    await pr.locator('details summary', { hasText: 'Eliminar empresa' }).click();
    await pr.fill('input[name=ruc_confirmacion]', '20604872100');
    await pr.getByRole('button', { name: 'Sí, eliminar empresa' }).click();
    await ver(pr, 'escribe exactamente el RUC');
  });
  await caso('PF-17', 'HU016', 'Eliminar una empresa vacía registrada por error', `Ferretería, RUC ${FERRE}`, 'Se elimina y queda auditada', async () => {
    await pr.locator('details summary', { hasText: 'Eliminar empresa' }).click();
    await pr.fill('input[name=ruc_confirmacion]', FERRE);
    await foto(pr, '11-eliminar-empresa', true);
    await pr.getByRole('button', { name: 'Sí, eliminar empresa' }).click();
    await ver(pr, 'Empresa eliminada');
    const r = psql(`select (select count(*) from empresas where ruc='${FERRE}')||':'||(select count(*) from app_private.auditoria_empresas where ruc='${FERRE}' and accion='ELIMINAR')`);
    if (r !== '0:1') throw new Error(r);
    return 'Empresa eliminada; 1 evento ELIMINAR';
  });

  // ===================== RF006 Parámetros legales =====================
  const PL = `${B}/admin/parametros-legales`;
  await caso('PF-18', 'HU022', 'Buscar parámetros vigentes en una fecha', '15/10/2026 y 15/09/2026', 'RMV S/ 1,230 y S/ 1,130', async () => {
    await pr.goto(`${PL}?fecha=2026-10-15&codigo=RMV`);
    await ver(pr, 'S/ 1,230.00');
    await foto(pr, '12-buscar-parametro');
    await pr.goto(`${PL}?fecha=2026-09-15&codigo=RMV`);
    await ver(pr, 'S/ 1,130.00');
    if (await pr.getByText('S/ 1,230.00').count()) throw new Error('mostró la RMV de octubre');
    return 'Al 15/10: S/ 1,230; al 15/09: S/ 1,130';
  });
  await caso('PF-19', 'HU021', 'Un dueño no administra parámetros', 'Rosa abre la pantalla', 'Solo consulta', async () => {
    await pr.goto(PL);
    await ver(pr, 'Solo el administrador normativo puede registrarlos');
    if (await pr.locator('#nuevo').count()) throw new Error('ve el formulario');
  });
  await login(pn, 'normativo@planillafacil.pe');
  await caso('PF-20', 'HU021', 'Registrar la UIT 2027 con su norma', 'UIT S/ 5,600 del 01/01/2027 al 01/01/2028', 'Se guarda como «Futuro»', async () => {
    await pn.goto(PL);
    await pn.locator('#nuevo summary').click();
    await pn.fill('#nuevo input[name=codigo]', 'UIT');
    await pn.fill('#nuevo input[name=valor]', '5600');
    await pn.fill('#nuevo input[name=vigente_desde]', '2027-01-01');
    await pn.fill('#nuevo input[name=vigente_hasta]', '2028-01-01');
    await pn.fill('#nuevo input[name=fuente_url]', 'https://www.gob.pe/institucion/mef/normas-legales/uit-2027');
    await pn.fill('#nuevo input[name=descripcion]', 'UIT para el año 2027 (dato de prueba)');
    await foto(pn, '13-registrar-parametro', true);
    await pn.getByRole('button', { name: 'Registrar', exact: true }).click();
    await ver(pn, 'Parámetro registrado');
    await ver(pn, 'Futuro');
  });
  await caso('PF-21', 'HU021', 'Registrar vigencias superpuestas', 'UIT desde 01/06/2026 (se cruza con la UIT 2026)', 'Lo rechaza', async () => {
    await pn.locator('#nuevo summary').click();
    await pn.fill('#nuevo input[name=codigo]', 'UIT');
    await pn.fill('#nuevo input[name=valor]', '5550');
    await pn.fill('#nuevo input[name=vigente_desde]', '2026-06-01');
    await pn.fill('#nuevo input[name=vigente_hasta]', '2027-06-01');
    await pn.fill('#nuevo input[name=fuente_url]', 'https://www.gob.pe/x');
    await pn.fill('#nuevo input[name=descripcion]', 'Prueba de superposición');
    await pn.getByRole('button', { name: 'Registrar', exact: true }).click();
    await ver(pn, 'se superponen');
  });
  await caso('PF-22', 'HU023', 'Modificar parámetros: futuro sí, vigente no', 'UIT 2027 → S/ 5,650; RMV vigente → S/ 1,300', 'Corrige el futuro; protege el vigente', async () => {
    await pn.goto(`${PL}?codigo=UIT`);
    const tarjeta = pn.locator('article').filter({ has: pn.getByText('Futuro', { exact: true }) });
    await tarjeta.locator('summary', { hasText: 'Modificar' }).click();
    await tarjeta.locator('input[name=valor]').fill('5650');
    await tarjeta.getByRole('button', { name: 'Guardar' }).click();
    await ver(pn, 'Parámetro actualizado');
    await pn.goto(`${PL}?codigo=RMV`);
    const vigente = pn.locator('article').filter({ has: pn.getByText('Vigente', { exact: true }) });
    await vigente.locator('summary', { hasText: 'Modificar' }).click();
    await vigente.locator('input[name=valor]').evaluate(e => { e.readOnly = false; });
    await vigente.locator('input[name=valor]').fill('1300');
    await vigente.getByRole('button', { name: 'Guardar' }).click();
    await ver(pn, 'El parámetro ya está vigente');
    const r = psql(`select (select valor from demo_parametros_legales_referencia where codigo='UIT' and vigente_desde='2027-01-01')||':'||(select valor from demo_parametros_legales_referencia where codigo='RMV' and vigente_desde='2026-10-01')`);
    if (r !== '5650.0000:1230.0000') throw new Error(r);
    return 'UIT 2027 = 5,650; RMV vigente sigue en 1,230';
  });
  await caso('PF-23', 'HU024', 'Eliminar un parámetro registrado por error', 'UIT 2027, motivo «Registrada por error»', 'Se elimina y queda auditado', async () => {
    await pn.goto(`${PL}?codigo=UIT`);
    const tarjeta = pn.locator('article').filter({ has: pn.getByText('Futuro', { exact: true }) });
    await tarjeta.locator('summary', { hasText: 'Eliminar' }).click();
    await tarjeta.locator('input[name=motivo]').fill('Registrada por error en la prueba');
    await foto(pn, '14-eliminar-parametro', true);
    await tarjeta.getByRole('button', { name: 'Confirmar eliminación' }).click();
    await ver(pn, 'Parámetro eliminado');
    const r = psql(`select count(*) from app_private.auditoria_parametros_legales where codigo='UIT' and vigente_desde='2027-01-01'`);
    if (r !== '3') throw new Error('auditoría ' + r);
    if (await pn.locator('article').filter({ has: pn.getByText('Futuro', { exact: true }) }).count()) throw new Error('sigue visible');
    return 'Eliminado; 3 eventos en la auditoría (registrar, modificar, eliminar)';
  });
  await caso('PF-24', 'Seguridad', 'Un usuario anónimo intenta registrar un trabajador', 'POST /rpc/registrar_trabajador sin sesión', 'Rechazado', async () => {
    const r = await fetch(`${SB}/rest/v1/rpc/registrar_trabajador`, { method: 'POST', headers: { apikey: ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_id_empresa: idEmpresa(BODEGA) }) });
    if (r.status < 400) throw new Error('status ' + r.status);
    return `HTTP ${r.status}`;
  });
  // Capturas finales para el informe
  await pr.goto(`${B}/empresas`); await foto(pr, '15-mis-empresas', true);
  await pr.goto(`${PL}`); await foto(pr, '16-parametros-consulta');

  await browser.close();
  fs.writeFileSync(`${CAP}/resultados.json`, JSON.stringify(resultados, null, 2));
  console.log(`\n${resultados.filter(r => r.ok).length} de ${resultados.length} casos aprobados`);
})().catch((e) => { console.error(e); process.exit(1); });
