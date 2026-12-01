const base = process.argv[2] || 'http://127.0.0.1:8099';
(async () => {
  const login = await fetch(base + '/api/admin/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'admin888' }),
  });
  const ck = (login.headers.get('set-cookie') || '').split(';')[0];
  console.log('login', login.status, ck ? 'cookie ok' : 'no cookie');
  const teams = await fetch(base + '/api/admin/teams', { headers: { cookie: ck } }).then(r => r.json());
  const g = {};
  teams.forEach(t => (t.lgs || []).forEach(l => { g[l] = (g[l] || 0) + 1; }));
  console.log('teams', teams.length, JSON.stringify(g));
  console.log('sample EPL', teams.filter(t => (t.lgs || []).includes('EPL')).map(t => t.cn).join('、'));
  console.log('sample WC', teams.filter(t => (t.lgs || []).includes('WC')).map(t => t.cn).slice(0, 12).join('、'));
})();
