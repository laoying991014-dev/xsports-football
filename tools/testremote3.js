const base = 'https://xsports-football.onrender.com';

(async () => {
  const h = await fetch(base + '/api/health').then((r) => r.json());
  console.log('health', JSON.stringify(h));
  const login = await fetch(base + '/api/admin/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'admin888' }),
  });
  console.log('login', login.status);
  const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
  const H = { cookie };
  const get = async (p) => {
    const r = await fetch(base + p, { headers: H });
    const t = await r.text();
    let d; try { d = JSON.parse(t); } catch (e) { d = t; }
    console.log(p, r.status, JSON.stringify(d).slice(0, 260));
    return d;
  };
  const stats = await get('/api/admin/stats');
  console.log('stats has users key', stats && 'users' in stats, 'betAmount' in (stats || {}));
  await get('/api/admin/users');
  await get('/api/admin/ledger');
  await get('/api/admin/bets?limit=5');
  const page = await fetch(base + '/admin').then((r) => r.text());
  const pub = await fetch(base + '/').then((r) => r.text());
  console.log('admin tabs', page.includes('用户管理'), page.includes('账单管理'), '| front client id', pub.includes('xsports_client_id'));
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
