const jc = require('../src/jc');
(async () => {
  const lr = await jc.fetchList();
  console.log('ok=', lr.ok, 'day=', JSON.stringify(lr.day), 'groups=', lr.groups, 'events=', lr.list.length);
  if (!lr.ok) { console.log(lr.error); return; }
  const byLg = {};
  let noTime = 0, noOdds = 0, sameTeam = 0;
  for (const m of lr.list) {
    byLg[m.leagueChs] = (byLg[m.leagueChs] || 0) + 1;
    const t = jc.kickoffLocal(m.matchTime);
    if (!t.day) noTime++;
  }
  console.log('按联赛:', JSON.stringify(byLg, null, 1));
  // 抽样取 3 场看更多赔率是否齐全
  for (const m of lr.list.slice(0, 5)) {
    const more = await jc.fetchMore(m.matchId);
    const o = jc.mapOdds(more);
    console.log(m.lotteryId, m.homeChs, 'vs', m.awayChs, '| spf=', o.h, o.d, o.a, '| odds keys=', Object.keys(o).join(','));
  }
})().catch(e => { console.error(e); process.exit(1); });
