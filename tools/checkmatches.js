const P = require('pg');
(async () => {
  const c = new P.Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  const r = await c.query("select id, day, time, st, min, sc_h, sc_a, hidden from matches order by day, time limit 8");
  console.log(JSON.stringify(r.rows, null, 2));
  await c.end();
})().catch(e => { console.log('ERR', e.message); process.exit(1); });
