const { Client } = require('pg');
(async () => {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  const r = await c.query(`
    select t.id, t.cn, t.en, t.lgs
    from teams t
    where (t.logo is null or t.logo = '')
    and not exists (select 1 from matches m where m.h=t.id or m.a=t.id)
    order by t.lgs, t.en
  `);
  console.log('未参赛且无徽标:', r.rows.length);
  for (const t of r.rows) console.log(`${t.id} | ${t.cn} | ${t.en} | ${t.lgs}`);
  await c.end();
})().catch(e => { console.error(e); process.exit(1); });
