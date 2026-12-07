const { Pool } = require('pg');
(async () => {
  const p = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
  const r = await p.query(`select m.lg, t.id, t.cn, t.en from matches m join teams t on t.id in (m.h, m.a)
    where m.lg in ('EPL','LALIGA','SERIEA','BUNDES','LIGUE1','荷甲','葡超','英冠','德乙','法乙','BELGIUM_FIRST_DIV','AUSTRIA_BUNDESLIGA')
    order by m.lg, t.cn`);
  const by = {};
  for (const x of r.rows) { (by[x.lg] ||= new Map()).set(x.id, x.cn + '/' + x.en); }
  for (const [lg, mp] of Object.entries(by)) {
    console.log('==', lg);
    console.log([...mp.values()].join(' | '));
  }
  await p.end();
})();
