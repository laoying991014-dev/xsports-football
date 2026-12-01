const base = 'https://xsports-football.onrender.com';
const jar = {};
async function call(path, opt = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (jar.xs_uid) headers.cookie = 'xs_uid=' + jar.xs_uid;
  const r = await fetch(base + path, { method: opt.method || 'GET', headers, body: opt.body ? JSON.stringify(opt.body) : undefined });
  const sc = r.headers.get('set-cookie');
  if (sc) { const kv = sc.split(';')[0].split('='); jar[kv[0]] = kv[1]; }
  let d = null;
  try { d = await r.json(); } catch (e) {}
  return { status: r.status, d };
}
(async () => {
  const u = 'probe' + String(Date.now()).slice(-6);
  console.log('register:', JSON.stringify(await call('/api/auth/register', { method: 'POST', body: { username: u, password: 'probe123456', nickname: '上线验证' } })));
  console.log('me:', JSON.stringify((await call('/api/auth/me')).d));
  const boot = await fetch(base + '/api/bootstrap').then((r) => r.json());
  const mid = boot.matches[0].id;
  const bet = await call('/api/bets', { method: 'POST', body: { ticket: 'PROBEBET', items: [{ mid, mk: '1x2', pk: 'h', od: 2.1 }], stake: 500, ret: 1050 } });
  console.log('bet:', JSON.stringify(bet));
  console.log('my bets:', JSON.stringify((await call('/api/my/bets')).d).slice(0, 300));
  console.log('my ledger:', JSON.stringify((await call('/api/my/ledger')).d).slice(0, 300));
  console.log('CLEAN_USERNAME=' + u, 'TICKET=PROBEBET');
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
