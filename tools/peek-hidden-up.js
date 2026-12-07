const { Client } = require('pg');
(async () => {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  const by = await c.query("select lg, count(*) n from matches where hidden is true and st='up' group by lg order by n desc");
  console.log('== hidden up 按联赛');
  by.rows.forEach(r => console.log(`${r.lg} ${r.n}`));
  const rows = await c.query("select id, lg, h, a, day, time, jc from matches where hidden is true and st='up' order by day, time");
  console.log('\n== hidden up 明细 (' + rows.rows.length + ')');
  rows.rows.forEach(r => console.log(`${r.id} | ${r.lg} | ${r.h} vs ${r.a} | ${r.day} ${r.time} | ${r.jc||'-'}`));
  // 检查与可见赛事是否重复（同日同时同对阵）
  const dup = await c.query(`select h.hidden, count(*) from matches m join matches h on m.h=h.h and m.a=h.a and m.day=h.day and abs(extract(epoch from (m.time::time-h.time::time)))<=2700 where m.hidden is true and h.hidden is not true group by m.hidden`);
  console.log('\n与可见重复:', dup.rows);
  await c.end();
})().catch(e => { console.error(e); process.exit(1); });
