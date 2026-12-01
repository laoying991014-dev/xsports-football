const base = 'http://127.0.0.1:8099';

async function main() {
  const health = await fetch(base + '/api/health').then((r) => r.json());
  console.log('health', JSON.stringify(health));

  const login = await fetch(base + '/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'admin888' }),
  });
  const cookie = login.headers.get('set-cookie');
  console.log('login', login.status, (cookie || '').slice(0, 40) + '...');

  const bad = await fetch(base + '/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'wrong' }),
  });
  console.log('login wrong pass ->', bad.status);

  const noAuth = await fetch(base + '/api/admin/stats');
  console.log('unauth stats ->', noAuth.status);

  const stats = await fetch(base + '/api/admin/stats', { headers: { cookie: cookie.split(';')[0] } }).then((r) => r.json());
  console.log('stats', JSON.stringify(stats));

  const bet = await fetch(base + '/api/bets', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ticket: 'TY20261201-' + String(Date.now()).slice(-4),
      items: [{ mid: 'm01', mk: '1x2', pk: 'h', od: 2.15 }],
      stake: 100,
      ret: 215,
    }),
  }).then((r) => r.json());
  console.log('bet', JSON.stringify(bet));

  const bets = await fetch(base + '/api/admin/bets?limit=5', { headers: { cookie: cookie.split(';')[0] } }).then((r) => r.json());
  console.log('bets count', bets.length, bets[0] ? bets[0].ticket + ' ' + bets[0].status : 'none');

  const patch = await fetch(base + '/api/admin/matches/m01', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', cookie: cookie.split(';')[0] },
    body: JSON.stringify({ st: 'live', min: 70, sc: [2, 1] }),
  }).then((r) => r.json());
  console.log('patch match', JSON.stringify(patch));

  const html = await fetch(base + '/').then((r) => r.text());
  console.log('index html', html.length, html.includes('/api/bootstrap'));
  const admin = await fetch(base + '/admin');
  console.log('admin page status', admin.status);
}

main().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
