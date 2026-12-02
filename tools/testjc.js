const { Client } = require('pg');
const jc = require('../src/jc');
(async () => {
  const c = new Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
  await c.connect();
  await c.query("alter table matches add column if not exists jc text");
  console.log('column ok');
  const out = await jc.syncJc(c);
  console.log(JSON.stringify(out, null, 1));
  const q = await c.query("select m.id,m.lg,m.day,m.time,th.cn h,ta.cn a,m.jc,m.odds ? 'sc' has_sc, m.odds ? 'g' has_g, m.odds ? 'ht' has_ht from matches m join teams th on th.id=m.h join teams ta on ta.id=m.a where m.jc is not null order by m.day,m.time");
  console.log('jc rows', q.rowCount);
  q.rows.forEach(r => console.log(r.day, r.time, r.lg, r.h, 'v', r.a, r.jc, 'sc', r.has_sc, 'g', r.has_g, 'ht', r.has_ht));
  await c.end();
})();
