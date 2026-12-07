const { Client } = require('pg');
(async () => {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  const dup = await c.query(`
    select m.id hid_id, m.lg, m.h, m.a, m.day, m.time, v.id vis_id
    from matches m join matches v
      on m.h=v.h and m.a=v.a and m.day=v.day
      and abs(extract(epoch from (m.time::time - v.time::time))) <= 2700
    where m.hidden is true and v.hidden is not true`);
  console.log('与可见重复的隐藏未赛:', dup.rows.length);
  dup.rows.forEach(r => console.log(r));
  // 隐藏未赛里相互重复
  const self = await c.query(`
    select a.id, b.id, a.h, a.a, a.day from matches a join matches b
      on a.h=b.h and a.a=b.a and a.day=b.day and a.id<b.id
      and abs(extract(epoch from (a.time::time-b.time::time))) <= 2700
    where a.hidden is true and b.hidden is true`);
  console.log('隐藏未赛内部重复:', self.rows.length);
  self.rows.forEach(r => console.log(r));
  await c.end();
})().catch(e => { console.error(e); process.exit(1); });
