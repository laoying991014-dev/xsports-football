const { Client } = require('pg');
(async () => {
  const c = new Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
  await c.connect();
  await c.query('alter table matches add column if not exists hidden boolean default false');
  const u = await c.query("update matches set hidden = true where jc is null and st <> 'ft' and day >= '2026-12-02'");
  console.log('hidden rows', u.rowCount);
  const q=await c.query("select count(*) n from matches where hidden is not true");
  console.log('visible', q.rows[0].n);
  await c.end();
})();
