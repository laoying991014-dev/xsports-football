/* 清理重复赛事：同天同时同对阵只留一条（优先保留有竞彩编号的），未被注单引用才删除 */
const { Pool } = require('pg');
(async () => {
  const p = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
  const c = await p.connect();
  const { rows: groups } = await c.query(`
    select day, time, h, a, array_agg(id) ids from matches
    group by day, time, h, a having count(*) > 1`);
  let removed = 0;
  for (const g of groups) {
    const rows = (await c.query(`select id, jc, hidden from matches where day=$1 and time=$2 and h=$3 and a=$4 order by case when id like 'jc%' then 0 else 1 end, jc nulls last, id`, [g.day, g.time, g.h, g.a])).rows;
    const keeper = rows[0];
    for (const r of rows.slice(1)) {
      const u = await c.query(`select 1 from bets b where b.items @> jsonb_build_array(jsonb_build_object('mid', $1::text))`, [r.id]);
      if (u.rows.length) { console.log('KEPT referenced dup', r.id); continue; }
      await c.query(`delete from matches where id=$1`, [r.id]);
      // 同时清理关注
      await c.query(`delete from follows where mid=$1`, [r.id]);
      removed++;
      console.log('removed', r.id, '(jc=' + (r.jc || '-') + ') keeper', keeper.id);
    }
  }
  console.log('total removed:', removed);
  const left = await c.query(`select day,time,h,a,count(*)::int n from matches group by day,time,h,a having count(*)>1`);
  console.log('remaining dup groups:', left.rows.length);
  c.release(); await p.end();
})();
