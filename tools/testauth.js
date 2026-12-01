const base = process.env.BASE || 'http://127.0.0.1:8099';
const jar = {};
function cookieHeader() { return Object.entries(jar).map(([k, v]) => k + '=' + v).join('; '); }
async function call(path, opt = {}) {
  const r = await fetch(base + path, {
    method: opt.method || 'GET',
    headers: Object.assign({ 'Content-Type': 'application/json' }, jar.xs_uid ? { cookie: cookieHeader() } : {}),
    body: opt.body ? JSON.stringify(opt.body) : undefined,
  });
  const sc = r.headers.get('set-cookie');
  if (sc) { const kv = sc.split(';')[0].split('='); jar[kv[0]] = kv[1]; }
  let d = null;
  try { d = await r.json(); } catch (e) { d = null; }
  return { status: r.status, d };
}

(async () => {
  const u = 'tester' + String(Date.now()).slice(-6);
  console.log('guest bet:', JSON.stringify(await call('/api/bets', { method: 'POST', body: { ticket: 'x1', items: [{ mid: 'm01' }], stake: 10, ret: 20 } })));
  console.log('guest me:', JSON.stringify(await call('/api/auth/me')));
  console.log('register:', JSON.stringify(await call('/api/auth/register', { method: 'POST', body: { username: u, password: 'test123456', nickname: '测试玩家' } })));
  console.log('me:', JSON.stringify(await call('/api/auth/me')));
  console.log('bad login:', JSON.stringify(await call('/api/auth/login', { method: 'POST', body: { username: u, password: 'wrongpass' } })));
  console.log('bet over balance:', JSON.stringify(await call('/api/bets', { method: 'POST', body: { ticket: 'T2', items: [{ mid: 'm01', mk: '1x2', pk: 'h', od: 2.1 }], stake: 999999, ret: 2099998 } })));
  const bet = await call('/api/bets', { method: 'POST', body: { ticket: 'T3', items: [{ mid: 'm01', mk: '1x2', pk: 'h', od: 2.1 }], stake: 1200, ret: 2520 } });
  console.log('bet ok:', JSON.stringify(bet));
  console.log('my bets:', JSON.stringify((await call('/api/my/bets')).d));
  console.log('my ledger:', JSON.stringify((await call('/api/my/ledger')).d));
  console.log('pwd change wrong:', JSON.stringify(await call('/api/auth/password', { method: 'POST', body: { oldPassword: 'nope', newPassword: 'abc123456' } })));
  console.log('pwd change ok:', JSON.stringify(await call('/api/auth/password', { method: 'POST', body: { oldPassword: 'test123456', newPassword: 'abc123456' } })));
  await call('/api/auth/logout', { method: 'POST' });
  console.log('after logout me:', JSON.stringify(await call('/api/auth/me')));
  console.log('relogin new pwd:', JSON.stringify(await call('/api/auth/login', { method: 'POST', body: { username: u, password: 'abc123456' } })));
  console.log('USERNAME_FOR_CLEANUP=' + u);
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
