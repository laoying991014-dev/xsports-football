const base = 'https://xsports-football.onrender.com';
async function getText(p) {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(base + p, { headers: { 'cache-control': 'no-cache' } });
      return await r.text();
    } catch (e) { await new Promise((s) => setTimeout(s, 8000)); }
  }
  throw new Error('unreachable');
}
async function waitDeploy() {
  for (let i = 0; i < 60; i++) {
    const t = await getText('/?cb=' + Date.now());
    if (t.includes('xsports_state_v2')) { console.log('new version live after', i, 'tries'); return true; }
    console.log('still old version', i);
    await new Promise((s) => setTimeout(s, 8000));
  }
  return false;
}
(async () => {
  console.log('health:', (await getText('/api/health')).slice(0, 120));
  console.log('deployed:', await waitDeploy());
  const home = await getText('/?cb=' + Date.now());
  console.log('has register route:', home.includes('#register'));
  console.log('has guest login pill:', home.includes('m-login'));
  console.log('demo wording left:', (home.match(/演示/g) || []).length);
  const r = await fetch(base + '/api/bets', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ticket: 'PROBE', items: [{ mid: 'm01', mk: '1x2', pk: 'h', od: 2.1 }], stake: 10, ret: 21 }),
  });
  console.log('guest bet status:', r.status, JSON.stringify(await r.json()));
  const admin = await getText('/admin?cb=' + Date.now());
  console.log('admin page ok:', admin.includes('新增比赛') || admin.includes('赛事管理'), admin.length);
})();
