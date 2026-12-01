const base = 'https://xsports-football.onrender.com';
async function waitFor(needle, tries = 40) {
  for (let i = 0; i < tries; i++) {
    const t = await fetch(base + '/?cb=' + Date.now(), { headers: { 'cache-control': 'no-cache' } }).then((r) => r.text());
    if (t.includes(needle)) { console.log('live:', needle, 'after', i); return t; }
    await new Promise((s) => setTimeout(s, 8000));
  }
  console.log('timeout waiting for', needle);
  return '';
}
(async () => {
  const home = await waitFor('手机号');
  console.log('has phone placeholder:', home.includes('09 开头'));
  console.log('account-label left:', home.includes('登录账号'));
  const phone = '09' + String(Date.now()).slice(-8);
  const jar = {};
  async function call(p, opt = {}) {
    const headers = { 'Content-Type': 'application/json' };
    if (jar.xs_uid) headers.cookie = 'xs_uid=' + jar.xs_uid;
    const r = await fetch(base + p, { method: opt.method || 'GET', headers, body: opt.body ? JSON.stringify(opt.body) : undefined });
    const sc = r.headers.get('set-cookie'); if (sc) { const kv = sc.split(';')[0].split('='); jar[kv[0]] = kv[1]; }
    let d = null; try { d = await r.json(); } catch (e) {}
    return { status: r.status, d };
  }
  console.log('bad phone:', JSON.stringify(await call('/api/auth/register', { method: 'POST', body: { username: 'abc123', password: 'test123456' } })));
  console.log('register:', JSON.stringify(await call('/api/auth/register', { method: 'POST', body: { username: phone, password: 'test123456' } })));
  console.log('login after logout:', JSON.stringify(await call('/api/auth/login', { method: 'POST', body: { username: phone, password: 'test123456' } })));
  console.log('CLEAN_USERNAME=' + phone);
})();
