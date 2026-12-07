/* 诊断：找出同天同时同对阵的重复赛事，并标注是否被注单引用 */
const { Pool } = require('pg');
(async () => {
  const p = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
  const { rows } = await p.query(`
    select day, time, h, a, count(*)::int n,
           array_agg(jsonb_build_object('id', id, 'jc', jc, 'hidden', hidden, 'st', st)) rows
    from matches group by day, time, h, a having count(*) > 1 order by day, time`);
  console.log('duplicate groups:', rows.length);
  for (const g of rows) {
    const used = [];
    for (const r of g.rows) {
      const u = await p.query(`select 1 from bets b where b.items @> jsonb_build_array(jsonb_build_object('mid', $1::text))`, [r.id]);
      if (u.rows.length) used.push(r.id);
    }
    console.log(g.day, g.time, g.h, 'vs', g.a, 'n=' + g.n, 'used=' + JSON.stringify(used));
    for (const r of g.rows) console.log('   ', r.id, 'jc=' + (r.jc || '-'), 'hidden=' + r.hidden, r.st);
  }
  await p.end();
})();
