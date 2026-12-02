const P = require('pg');
(async () => {
  const c = new P.Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  const r = await c.query("select ticket, items, stake, ret, status from bets where status = 'pending'");
  console.log(JSON.stringify(r.rows, null, 2));
  await c.end();
})().catch(e => { console.log('ERR', e.message); process.exit(1); });
