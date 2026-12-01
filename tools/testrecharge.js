const base = process.env.BASE || 'http://127.0.0.1:8099';
(async () => {
  const phone = process.env.PHONE;
  const uid = process.env.UID;
  const jar = {};
  async function call(p, opt = {}) {
    const headers = { 'Content-Type': 'application/json' };
    if (jar.xs_uid) headers.cookie = 'xs_uid=' + jar.xs_uid;
    const r = await fetch(base + p, { method: opt.method || 'GET', headers, body: opt.body ? JSON.stringify(opt.body) : undefined });
    const sc = r.headers.get('set-cookie'); if (sc) { const kv = sc.split(';')[0].split('='); jar[kv[0]] = kv[1]; }
    let d = null; try { d = await r.json(); } catch (e) {}
    return { status: r.status, d };
  }
  // 管理员充值 1000
  const a = await fetch(base + '/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'admin', password: 'admin888' }) });
  const ck = (a.headers.get('set-cookie') || '').split(';')[0];
  const rc = await fetch(base + '/api/admin/users/' + uid + '/balance', {
    method: 'POST', headers: { 'Content-Type': 'application/json', cookie: ck },
    body: JSON.stringify({ kind: 'recharge', amount: 1000, remark: '测试充值' }),
  });
  console.log('admin recharge:', rc.status, (await rc.text()).slice(0, 200));
  // 玩家登录后看余额并投注
  console.log('login:', JSON.stringify(await call('/api/auth/login', { method: 'POST', body: { username: phone, password: 'test123456' } })));
  console.log('ledger:', JSON.stringify((await call('/api/my/ledger')).d));
  console.log('bet:', JSON.stringify(await call('/api/bets', { method: 'POST', body: { ticket: 'T1', items: [{ mid: 'm01', mk: '1x2', pk: 'h', od: 2.1 }], stake: 200, ret: 420 } })));
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
