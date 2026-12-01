const base = process.argv[2] || 'https://xsports-football.onrender.com';

async function get(path, opt) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 70000);
  try {
    return await fetch(base + path, Object.assign({ signal: ctrl.signal }, opt || {}));
  } finally {
    clearTimeout(t);
  }
}

(async () => {
  const h = await get('/api/health').then((r) => r.json());
  console.log('health', JSON.stringify(h));

  const b = await get('/api/bootstrap').then((r) => r.json());
  console.log('bootstrap teams', Object.keys(b.teams || {}).length, 'matches', (b.matches || []).length, 'logos', Object.keys(b.logos || {}).length, 'news', (b.news || []).length);
  console.log('sample', JSON.stringify((b.matches || [])[0]));

  const login = await get('/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'admin888' }),
  });
  const cookie = login.headers.get('set-cookie') || '';
  console.log('login', login.status, cookie.slice(0, 24) + '...');

  const stats = await get('/api/admin/stats', { headers: { cookie: cookie.split(';')[0] } }).then((r) => r.json());
  console.log('stats', JSON.stringify(stats));

  const home = await get('/').then((r) => r.text());
  console.log('home html', home.length, 'api-driven:', home.includes('/api/bootstrap'));

  const admin = await get('/admin');
  console.log('admin page', admin.status, (await admin.text()).length);
})().catch((e) => { console.error('FAIL', e.name, e.message); process.exit(1); });
