const base = process.argv[2] || 'http://127.0.0.1:8099';
const post = (url, body, cookie) => fetch(base + url, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, cookie ? { cookie } : {}), body: JSON.stringify(body || {}) });
const patch = (url, body, cookie) => fetch(base + url, { method: 'PATCH', headers: Object.assign({ 'Content-Type': 'application/json' }, cookie ? { cookie } : {}), body: JSON.stringify(body || {}) });
(async () => {
  const al = await post('/api/admin/login', { username: 'admin', password: 'admin888' });
  const ck = (al.headers.get('set-cookie') || '').split(';')[0];
  const phone = '0988001200';
  const reg = await post('/api/auth/register', { username: phone, password: 'test1234', nickname: '结算测试' });
  const rj = await reg.json();
  const uid = rj.user && rj.user.uid;
  const pck = (reg.headers.get('set-cookie') || '').split(';')[0];
  const rc = await post('/api/admin/users/' + uid + '/balance', { kind: 'recharge', amount: 9000, remark: '测试' }, ck);
  console.log('user', uid, 'recharge', rc.status);

  async function bet(name, items, stake) {
    const r = await post('/api/bets', { ticket: 'TYT' + name + Date.now().toString().slice(-6), items, stake }, pck);
    const d = await r.json();
    console.log('bet', name, r.status, JSON.stringify(d).slice(0, 120));
    return d;
  }
  // m03 = TOT 1 : 2 MUN (ft) ；m10 = BAY 3 : 2 BVB (ft)
  await bet('win1x2', [{ mk: '1x2', pk: 'a', mid: 'm03', od: 2.55 }], 1000);
  await bet('lose1x2', [{ mk: '1x2', pk: 'h', mid: 'm03', od: 2.6 }], 1000);
  await bet('winGoals', [{ mk: 'goals', pk: 'g3', mid: 'm03', od: 4.6 }], 1000);
  await bet('winOU', [{ mk: 'ou', pk: 'over', mid: 'm10', od: 1.82 }], 1000);
  await bet('winScore', [{ mk: 'score', pk: 's32', mid: 'm10', od: 9.4 }], 1000);
  await bet('parlayWin', [
    { mk: '1x2', pk: 'a', mid: 'm03', od: 2.55 },
    { mk: '1x2', pk: 'h', mid: 'm10', od: 1.65 },
  ], 1000);
  await bet('parlayLose', [
    { mk: '1x2', pk: 'h', mid: 'm03', od: 2.6 },
    { mk: '1x2', pk: 'h', mid: 'm10', od: 1.65 },
  ], 1000);

  const before = await fetch(base + '/api/my/bets', { headers: { cookie: pck } }).then((r) => r.json());
  console.log('bets before settle:', before.map((b) => b.ticket.slice(0, 9) + ':' + b.status).join(' '));

  const s = await patch('/api/admin/matches/m03', { sc: [1, 2] }, ck).then((r) => r.json());
  console.log('settle summary:', JSON.stringify(s.settle));

  const after = await fetch(base + '/api/my/bets', { headers: { cookie: pck } }).then((r) => r.json());
  console.log('bets after:', after.map((b) => (b.items[0].mk) + ':' + b.status + ':' + b.ret).join(' | '));
  const me = await fetch(base + '/api/auth/me', { headers: { cookie: pck } }).then((r) => r.json());
  console.log('balance after:', me.user && me.user.balance);
  console.log('CLEAN_PHONE', phone, uid);
})();
