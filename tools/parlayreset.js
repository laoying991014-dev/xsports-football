const base = process.argv[2] || 'http://127.0.0.1:8099';
(async () => {
  const al = await fetch(base + '/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'admin', password: 'admin888' }) });
  const ck = (al.headers.get('set-cookie') || '').split(';')[0];
  const r = await fetch(base + '/api/admin/parlay', { method: 'PUT', headers: { 'Content-Type': 'application/json', cookie: ck }, body: JSON.stringify({ enabled: false, bonus: { 2: 5, 3: 10, 4: 15, 5: 20, 6: 25 } }) });
  console.log('reset:', r.status, JSON.stringify(await r.json()));
})();
