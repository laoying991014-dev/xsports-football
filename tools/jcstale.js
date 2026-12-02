const { Client } = require('pg');
(async () => {
  const c = new Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
  await c.connect();
  const q=await c.query("select count(*) n from matches where jc is null and st<>'ft' and day >= '2026-12-02'");
  console.log('future non-jc',q.rows[0].n);
  const b=await c.query("select count(*) n from bets where status='pending'");
  console.log('pending bets',b.rows[0].n);
  const b2=await c.query("select ticket,stake,created_at from bets where status='pending' order by created_at desc limit 5");
  console.log(b2.rows);
  await c.end();
})();
