const { Client } = require('pg');
(async () => {
  const c = new Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
  await c.connect();
  const r = await c.query("delete from bets where client = '' or client is null");
  console.log('deleted anonymous bets', r.rowCount);
  const q = await c.query('select (select count(*) from bets) b, (select count(*) from users) u, (select count(*) from ledger) l');
  console.log(q.rows[0]);
  await c.end();
})();
