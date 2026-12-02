const { Client } = require('pg');
(async () => {
  const c = new Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
  await c.connect();
  const q = await c.query("select id,cn,en,ab,lgs,logo is not null haslogo from teams where cn in ('全北现代','大阪钢巴') or en ilike '%Jeonbuk%' or en ilike '%Gamba%'");
  console.log(q.rows);
  const al = require('../data/team-aliases.json');
  for (const lg of Object.keys(al)) for (const k of Object.keys(al[lg])) if (/jeonbuk|gamba/i.test(k)) console.log('alias', lg, k, al[lg][k]);
  await c.end();
})();
