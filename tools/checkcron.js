const P = require('pg');
(async () => {
  const c = new P.Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  const r = await c.query("select value from settings where key='jc_results_last'");
  console.log(JSON.stringify(r.rows[0] || null));
  await c.end();
})().catch(e => { console.log('ERR', e.message); process.exit(1); });
