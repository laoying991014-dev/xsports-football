const base = process.argv[2] || 'http://127.0.0.1:8099';
(async () => {
  const j = (r) => r.json();
  // admin
  const al = await fetch(base + '/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'admin', password: 'admin888' }) });
  const ck = (al.headers.get('set-cookie') || '').split(';')[0];
  console.log('parlay before:', JSON.stringify(await fetch(base + '/api/admin/parlay', { headers: { cookie: ck } }).then(j)));
  const put = await fetch(base + '/api/admin/parlay', { method: 'PUT', headers: { 'Content-Type': 'application/json', cookie: ck }, body: JSON.stringify({ enabled: true, bonus: { 2: 10, 3: 15, 4: 20, 5: 25, 6: 30 } }) });
  console.log('put:', put.status, JSON.stringify(await put.json()));
  // player
  const reg = await fetch(base + '/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: '0988770033', password: 'test1234', name: '串关测试' }) });
  const rj = await j(reg);
  const uid = rj.user && rj.user.uid;
  const ck2 = (reg.headers.get('set-cookie') || '').split(';')[0];
  const rc = await fetch(base + '/api/admin/users/' + uid + '/balance', { method: 'POST', headers: { 'Content-Type': 'application/json', cookie: ck }, body: JSON.stringify({ kind: 'recharge', amount: 3000, remark: '测试' }) });
  console.log('recharge:', rc.status);
  const boot = await fetch(base + '/api/bootstrap').then(j);
  console.log('bootstrap parlay:', JSON.stringify(boot.parlay));
  const ms = boot.matches.filter((m) => m.st === 'up').slice(0, 2);
  const items = ms.map((m) => ({ mk: '1x2', pk: 'h', mid: m.id, od: m.o.h }));
  const resp = await fetch(base + '/api/bets', { method: 'POST', headers: { 'Content-Type': 'application/json', cookie: ck2 }, body: JSON.stringify({ ticket: 'TYTEST' + Date.now(), items, stake: 1000, ret: 999999 }) });
  const rjb = await j(resp);
  const expect = Math.round(1000 * items[0].od * items[1].od * 1.1 * 100) / 100;
  console.log('bet:', resp.status, JSON.stringify(rjb).slice(0, 160));
  console.log('expect ret', expect, 'got', rjb.ret, expect === rjb.ret ? 'OK' : 'MISMATCH');
  // 伪造赔率测试
  const fake = await fetch(base + '/api/bets', { method: 'POST', headers: { 'Content-Type': 'application/json', cookie: ck2 }, body: JSON.stringify({ ticket: 'TYFAKE' + Date.now(), items: [{ mk: '1x2', pk: 'h', mid: ms[0].id, od: 99 }], stake: 100 }) });
  console.log('fake odds:', fake.status, JSON.stringify(await fake.json()));
  console.log('UID', uid);
})();

