const { Client } = require('pg');
(async () => {
  const c = new Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
  await c.connect();
  const q=await c.query("select ticket,status,items from bets order by id desc limit 2");
  console.log(JSON.stringify(q.rows,null,1).slice(0,900));
  await c.end();
})();
