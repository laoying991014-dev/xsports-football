const { Client } = require('pg');
(async () => {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  const tot = await c.query('select count(*) total, count(*) filter (where hidden is not true) visible, count(*) filter (where hidden is true) hidden from matches');
  console.log('总览:', tot.rows[0]);
  const by = await c.query("select hidden, st, count(*) n, min(day) mind, max(day) maxd from matches group by hidden, st order by n desc");
  by.rows.forEach(r => console.log(`hidden=${r.hidden} st=${r.st} n=${r.n} day=${r.mind}~${r.maxd}`));
  const hid = await c.query("select lg, h, a, day, time, st, jc from matches where hidden is true order by day limit 40");
  console.log('\n== hidden 明细');
  hid.rows.forEach(r => console.log(`${r.lg} | ${r.h} vs ${r.a} | ${r.day} ${r.time} | ${r.st} | ${r.jc||''}`));
  await c.end();
})().catch(e => { console.error(e); process.exit(1); });
