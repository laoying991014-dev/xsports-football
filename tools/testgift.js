const base = process.env.BASE || 'http://127.0.0.1:8099';
const jar = {};
async function call(p, opt = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (jar.xs_uid) headers.cookie = 'xs_uid=' + jar.xs_uid;
  const r = await fetch(base + p, { method: opt.method || 'GET', headers, body: opt.body ? JSON.stringify(opt.body) : undefined });
  const sc = r.headers.get('set-cookie'); if (sc) { const kv = sc.split(';')[0].split('='); jar[kv[0]] = kv[1]; }
  let d = null; try { d = await r.json(); } catch (e) {}
  return { status: r.status, d };
}
(async () => {
  const phone = '09' + String(Date.now()).slice(-8);
  const reg = await call('/api/auth/register', { method: 'POST', body: { username: phone, password: 'test123456', nickname: '零余额测试' } });
  console.log('register:', JSON.stringify(reg));
  console.log('ledger after register:', JSON.stringify((await call('/api/my/ledger')).d));
  const bet = await call('/api/bets', { method: 'POST', body: { ticket: 'T0', items: [{ mid: 'm01', mk: '1x2', pk: 'h', od: 2.1 }], stake: 100, ret: 210 } });
  console.log('bet with 0 balance:', JSON.stringify(bet));
  console.log('PHONE=' + phone + ' UID=' + reg.d.user.uid);
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
