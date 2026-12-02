const b = 'https://xsports-football.onrender.com';
(async () => {
  const r = await fetch(b + '/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'admin', password: 'admin888' }) });
  console.log('login', r.status);
  const ck = (r.headers.get('set-cookie') || '').split(';')[0];
  const s = await fetch(b + '/api/admin/bet-summary', { headers: { Cookie: ck } });
  const j = await s.json();
  console.log('summary', s.status, Array.isArray(j) ? j.length : j);
  if (Array.isArray(j)) for (const x of j.slice(0, 6)) console.log(x.h, 'vs', x.a, '主', x.homeStake, '平', x.drawStake, '客', x.awayStake, '总', x.totalStake, '赔', x.odds, '实际', x.actualProfit, '理论', x.scenario);
})();
