const { Client } = require('pg');
const jc = require('../src/jc');
(async () => {
  const c = new Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
  await c.connect();
  const d1 = await c.query("delete from matches where id like 'jc%'");
  const d2 = await c.query("delete from teams where id like 'J%' and not exists(select 1 from matches m where m.h=teams.id or m.a=teams.id)");
  console.log('deleted matches', d1.rowCount, 'teams', d2.rowCount);
  const out = await jc.syncJc(c);
  console.log(JSON.stringify(out, null, 1));
  const q = await c.query("select m.day,m.time,m.lg,th.cn h,th.ab hab,ta.cn a,ta.ab aab,m.jc,m.id from matches m join teams th on th.id=m.h join teams ta on ta.id=m.a where m.jc is not null order by m.day,m.time");
  q.rows.forEach(r => console.log(r.day, r.time, r.lg, r.h+'('+r.hab+')', 'v', r.a+'('+r.aab+')', r.jc, r.id));
  const m = await c.query("select count(*) filter (where id like 'jc%') jcnew, count(*) filter (where jc is not null and id not like 'jc%') merged from matches");
  console.log(m.rows[0]);
  await c.end();
})();
