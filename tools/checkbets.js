const P = require('pg');
(async () => {
  const c = new P.Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  const r = await c.query('select ticket, status, stake, ret from bets order by id');
  console.log(JSON.stringify(r.rows, null, 2));
  await c.end();
})().catch(e => { console.log('ERR', e.message); process.exit(1); });
