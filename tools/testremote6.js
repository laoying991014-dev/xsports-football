const base = 'https://xsports-football.onrender.com';
(async () => {
  const r = await fetch(base + '/api/admin/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'admin888' }),
  });
  const ck = (r.headers.get('set-cookie') || '').split(';')[0];
  console.log('login', r.status, ck ? 'cookie ok' : 'no cookie');
  const h = { cookie: ck };
  for (const p of ['/api/admin/stats', '/api/admin/users', '/api/admin/ledger', '/api/admin/bets']) {
    const res = await fetch(base + p, { headers: h });
    const t = await res.text();
    console.log(p, res.status, t.slice(0, 160));
  }
  const page = await fetch(base + '/admin').then((x) => x.text());
  console.log('admin page tabs:', ['赛事管理', '投注记录', '用户管理', '账单管理'].map((k) => k + '=' + page.includes(k)).join(' '));
})();
