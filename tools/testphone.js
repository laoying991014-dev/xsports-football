const base = process.env.BASE || 'http://127.0.0.1:8099';
const jar = {};
async function call(p, opt = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (jar.xs_uid) headers.cookie = 'xs_uid=' + jar.xs_uid;
  const r = await fetch(base + p, { method: opt.method || 'GET', headers, body: opt.body ? JSON.stringify(opt.body) : undefined });
  const sc = r.headers.get('set-cookie');
  if (sc) { const kv = sc.split(';')[0].split('='); jar[kv[0]] = kv[1]; }
  let d = null; try { d = await r.json(); } catch (e) {}
  return { status: r.status, d };
}
(async () => {
  const phone = '09' + String(Date.now()).slice(-8);
  console.log('bad phone:', JSON.stringify(await call('/api/auth/register', { method: 'POST', body: { username: '123456', password: 'test123456' } })));
  console.log('register:', JSON.stringify(await call('/api/auth/register', { method: 'POST', body: { username: phone, password: 'test123456', nickname: '手机号测试' } })));
  console.log('dup:', JSON.stringify(await call('/api/auth/register', { method: 'POST', body: { username: phone, password: 'test123456' } })));
  console.log('me:', JSON.stringify((await call('/api/auth/me')).d));
  await call('/api/auth/logout', { method: 'POST' });
  console.log('login:', JSON.stringify(await call('/api/auth/login', { method: 'POST', body: { username: phone, password: 'test123456' } })));
  console.log('PHONE=' + phone);
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
