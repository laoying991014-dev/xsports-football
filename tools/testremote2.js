const base = 'https://xsports-football.onrender.com';

(async () => {
  const h = await fetch(base + '/api/health').then((r) => r.json());
  console.log('health', JSON.stringify(h));

  const login = await fetch(base + '/api/admin/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'admin888' }),
  });
  console.log('login status', login.status);
  const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
  const H = { 'Content-Type': 'application/json', cookie };

  const teams = await fetch(base + '/api/admin/teams', { headers: H }).then((r) => r.json());
  console.log('teams api', Array.isArray(teams) ? teams.length : JSON.stringify(teams));

  const created = await fetch(base + '/api/admin/matches', {
    method: 'POST', headers: H,
    body: JSON.stringify({
      id: 'mtmp1', lg: 'EPL', h: 'LIV', a: 'CHE', day: 'today', time: '23:00',
      venue: '安菲尔德球场', ref: 'A. Ref', st: 'up',
      o: { h: 2.2, d: 3.5, a: 3.1, ahl: '-0.5', ah: [1.92, 1.98], oul: '3', ou: [1.9, 2.0] },
    }),
  }).then((r) => r.json());
  console.log('POST match', JSON.stringify(created));

  const patch = await fetch(base + '/api/admin/matches/mtmp1', {
    method: 'PATCH', headers: H,
    body: JSON.stringify({ o: { h: 1.9, d: 3.8, a: 3.9, ahl: '-1', ah: [2.05, 1.85], oul: '2.5/3', ou: [1.86, 2.04] } }),
  }).then((r) => r.json());
  console.log('PATCH odds', JSON.stringify(patch));

  const list = await fetch(base + '/api/admin/matches', { headers: H }).then((r) => r.json());
  const f = list.find((m) => m.id === 'mtmp1');
  console.log('odds now', JSON.stringify(f && f.o));

  const boot = await fetch(base + '/api/bootstrap').then((r) => r.json());
  console.log('front sees match', !!boot.matches.find((m) => m.id === 'mtmp1'));

  const del = await fetch(base + '/api/admin/matches/mtmp1', { method: 'DELETE', headers: H }).then((r) => r.json());
  console.log('DELETE', JSON.stringify(del));
  const adminPage = await fetch(base + '/admin');
  console.log('admin page', adminPage.status, (await adminPage.text()).includes('新增比赛'));
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
