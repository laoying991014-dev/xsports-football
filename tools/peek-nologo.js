const { Client } = require('pg');
(async () => {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  const r = await c.query(`
    select t.id, t.cn, t.en, t.lgs, t.logo
    from teams t
    where exists (select 1 from matches m where m.h = t.id or m.a = t.id)
      and (t.logo is null or t.logo = '')
    order by t.lgs::text, t.cn`);
  console.log('缺徽标且被引用的球队:', r.rows.length);
  r.rows.forEach(t => console.log(`${t.id} | ${t.cn} | ${t.en} | ${(t.lgs||[]).join(',')}`));
  const all = await c.query('select count(*) total, count(*) filter (where logo is null or logo = \'\') nologo from teams');
  console.log('\n球队总数/无徽标:', all.rows[0]);
  await c.end();
})().catch(e => { console.error(e); process.exit(1); });
