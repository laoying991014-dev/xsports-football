const { Client } = require('pg');
(async () => {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  const dup = await c.query(`
    select m.id hid_id, m.lg, m.h, m.a, m.day, v.id vis_id
    from matches m join matches v
      on m.h=v.h and m.a=v.a and m.day=v.day
      and abs(extract(epoch from (m.time::time - v.time::time))) <= 2700
    where m.hidden is true and v.hidden is not true and m.st='ft'`);
  console.log('隐藏已结束 与可见重复:', dup.rows.length);
  dup.rows.forEach(r => console.log(r));
  const cnt = await c.query("select count(*) n, min(day) mind, max(day) maxd from matches where hidden is true and st='ft'");
  console.log('隐藏已结束:', cnt.rows[0]);
  await c.end();
})().catch(e => { console.error(e); process.exit(1); });
