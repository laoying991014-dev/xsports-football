const { Client } = require('pg');
(async () => {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  const r = await c.query("select count(*) total, count(*) filter (where sc_h is not null) scored, count(*) filter (where sc_h is null) noscore from matches where hidden is true and st='ft'");
  console.log('隐藏已结束:', r.rows[0]);
  const up = await c.query("select count(*) n from matches where hidden is true and st='up'");
  console.log('隐藏未赛:', up.rows[0]);
  await c.end();
})().catch(e => { console.error(e); process.exit(1); });
