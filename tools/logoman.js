const { Pool } = require('pg');
const p = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
(async () => {
  const r = await p.query("select id, cn, en, ab, logo from teams where cn like '%曼彻斯特%' or en ilike '%manchester%' or ab in ('MUN','MCI','MAN','MNC') order by cn");
  console.log(r.rows);
  await p.end();
})().catch((e) => { console.error(e.message); process.exit(1); });
