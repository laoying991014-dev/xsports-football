const base = 'http://127.0.0.1:8099';
(async () => {
  const al = await fetch(base + '/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'admin', password: 'admin888' }) });
  const ack = (al.headers.get('set-cookie') || '').split(';')[0];
  const uid = 'U164499041';
  const rc = await fetch(base + '/api/admin/users/' + uid + '/balance', { method: 'POST', headers: { 'Content-Type': 'application/json', cookie: ack }, body: JSON.stringify({ kind: 'recharge', amount: 5000 }) });
  console.log('recharge', rc.status, await rc.text());
  const me = await fetch(base + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: '0988001300', password: 'test1234' }) });
  const ck = (me.headers.get('set-cookie') || '').split(';')[0];
  console.log('me', await me.text());
  const payload = { ticket: 'TYDBG' + Date.now(), items: [{ mk: 'ou', pk: 'over', mid: 'm10', od: 1.9 }], stake: 100 };
  console.log('payload', JSON.stringify(payload));
  const r = await fetch(base + '/api/bets', { method: 'POST', headers: { 'Content-Type': 'application/json', cookie: ck }, body: JSON.stringify(payload) });
  console.log('bet', r.status, await r.text());
})();
