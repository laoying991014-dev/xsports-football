const P = require('pg');
(async () => {
  const c = new P.Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  const r = await c.query("select id, st, sc_h, sc_a, day, time from matches where st = 'ft' and (sc_h is null or sc_a is null) order by day, time");
  console.log(JSON.stringify({ count: r.rowCount, rows: r.rows }));
  await c.end();
})().catch(e => { console.log('ERR', e.message); process.exit(1); });
