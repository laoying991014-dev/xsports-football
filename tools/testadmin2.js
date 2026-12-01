const base = 'http://127.0.0.1:8099';

(async () => {
  const login = await fetch(base + '/api/admin/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'admin888' }),
  });
  const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
  const H = { 'Content-Type': 'application/json', cookie };

  const teams = await fetch(base + '/api/admin/teams', { headers: H }).then((r) => r.json());
  console.log('teams', teams.length, teams[0] && teams[0].id + ' ' + teams[0].cn);

  const created = await fetch(base + '/api/admin/matches', {
    method: 'POST', headers: H,
    body: JSON.stringify({
      id: 'mtest', lg: 'EPL', h: 'TOT', a: 'NEW', day: 'tmr', time: '21:30',
      venue: '测试球场', ref: 'T. Test', st: 'up',
      o: { h: 2.4, d: 3.3, a: 2.9, ahl: '-0.5', ah: [1.95, 1.95], oul: '3', ou: [1.88, 2.02] },
    }),
  }).then((r) => r.json());
  console.log('create', JSON.stringify(created));

  const patchOdds = await fetch(base + '/api/admin/matches/mtest', {
    method: 'PATCH', headers: H,
    body: JSON.stringify({ o: { h: 1.95, d: 3.6, a: 3.7, ahl: '-1', ah: [2.0, 1.9], oul: '2.5/3', ou: [1.9, 1.96] } }),
  }).then((r) => r.json());
  console.log('patch odds', JSON.stringify(patchOdds));

  const list = await fetch(base + '/api/admin/matches', { headers: H }).then((r) => r.json());
  const found = list.find((m) => m.id === 'mtest');
  console.log('list count', list.length, 'mtest odds', JSON.stringify(found && found.o));

  const boot = await fetch(base + '/api/bootstrap').then((r) => r.json());
  const inBoot = boot.matches.find((m) => m.id === 'mtest');
  console.log('bootstrap has mtest', !!inBoot, inBoot && inBoot.time, inBoot && inBoot.venue);

  const del = await fetch(base + '/api/admin/matches/mtest', { method: 'DELETE', headers: H }).then((r) => r.json());
  console.log('delete', JSON.stringify(del));

  const after = await fetch(base + '/api/admin/matches', { headers: H }).then((r) => r.json());
  console.log('after delete count', after.length);
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
