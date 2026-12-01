const { Client } = require('pg');
(async () => {
  const c = new Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
  await c.connect();
  const u = await c.query('select uid,name,phone,username,balance,status,created_at from users order by created_at');
  console.table(u.rows);
  const b = await c.query('select id,ticket,client,stake,status from bets order by id');
  console.table(b.rows);
  const l = await c.query('select id,uid,kind,amount,remark from ledger order by id');
  console.table(l.rows);
  await c.end();
})();
