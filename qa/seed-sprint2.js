const crypto = require('crypto'); const { execSync } = require('child_process');
// Solo para el Supabase LOCAL de pruebas: nunca uses la clave de producción.
const S = process.env.JWT_SECRET || 'super-secret-jwt-token-with-at-least-32-characters-long';
const b = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const h = b({ alg: 'HS256', typ: 'JWT' }), p = b({ role: 'service_role', iss: 'local', iat: 1700000000, exp: 2000000000 });
const SR = `${h}.${p}.${crypto.createHmac('sha256', S).update(`${h}.${p}`).digest('base64url')}`;
(async () => {
  for (const email of ['rosa@bodegasanjuan.pe', 'ana@bodegasanjuan.pe', 'pedro@contadores.pe', 'luis@revisores.pe', 'normativo@planillafacil.pe']) {
    const r = await fetch((process.env.GOTRUE_URL || 'http://localhost:9999') + '/admin/users', { method: 'POST', headers: { Authorization: `Bearer ${SR}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: 'BodegaSegura2026', email_confirm: true }) });
    if (r.status !== 200) console.log(email, r.status);
  }
  execSync('psql -h localhost -p 5433 -U postgres -d pfsb2 -q -v ON_ERROR_STOP=1', { input: `INSERT INTO app_private.aprobadores_laborales (id_usuario) SELECT id FROM auth.users WHERE email='normativo@planillafacil.pe';` });
  console.log('seed5 ok');
})();
