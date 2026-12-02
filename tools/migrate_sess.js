const { Pool } = require('pg');
const p = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
(async () => {
  await p.query('alter table users add column if not exists sess text');
  const r = await p.query("select column_name from information_schema.columns where table_name='users' and column_name='sess'");
  console.log(r.rows);
  await p.end();
})().catch((e) => { console.error(e.message); process.exit(1); });
