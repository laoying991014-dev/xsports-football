const { Client } = require('pg');
(async () => {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  const g = await c.query("select lg, count(*) n, count(*) filter (where hidden is not true) visible from matches group by lg order by n desc");
  console.log('== 按联赛');
  g.rows.forEach(r => console.log(`${r.lg.padEnd(24)} total=${r.n} visible=${r.visible}`));
  const cup = await c.query("select id, lg, h, a, day, time, jc, hidden, st from matches where lg ilike '%荷兰%' or lg ilike '%杯%' order by day, time limit 30");
  console.log('\n== 杯赛场次');
  cup.rows.forEach(r => console.log(`${r.id} | ${r.lg} | ${r.h} vs ${r.a} | day=${r.day} time=${r.time} jc=${r.jc} hidden=${r.hidden} st=${r.st}`));
  await c.end();
})().catch(e => { console.error(e); process.exit(1); });
