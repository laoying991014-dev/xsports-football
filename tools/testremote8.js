const base = 'https://xsports-football.onrender.com';
(async () => {
  let html = '';
  for (let i = 0; i < 40; i++) {
    html = await fetch(base + '/?cb=' + Date.now(), { headers: { 'cache-control': 'no-cache' } }).then((r) => r.text());
    if (html.includes('注册成功后余额为 0')) { console.log('new copy live after', i); break; }
    await new Promise((s) => setTimeout(s, 8000));
  }
  console.log('zero-copy live:', html.includes('注册成功后余额为 0'), '| old gift copy left:', html.includes('赠送 100,000'));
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
  console.log('register:', JSON.stringify(await call('/api/auth/register', { method: 'POST', body: { username: phone, password: 'test123456', nickname: '零积分验证' } })));
  console.log('ledger:', JSON.stringify((await call('/api/my/ledger')).d));
  console.log('bet:', JSON.stringify(await call('/api/bets', { method: 'POST', body: { ticket: 'Z0', items: [{ mid: 'm01', mk: '1x2', pk: 'h', od: 2.1 }], stake: 100, ret: 210 } })));
  console.log('CLEAN_USERNAME=' + phone);
})();
