const { Client } = require('pg');
(async () => {
  const c = new Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
  await c.connect();
  const r = await c.query(`select m.lg, count(*)::int c from matches m join teams t on t.id=m.h where not (m.lg = any(t.lgs)) group by 1 order by 2 desc`);
  console.log('host mismatch by lg', r.rows);
  const r2 = await c.query(`select m.id, m.lg, th.cn hcn, th.en hen, ta.cn acn, ta.en aen from matches m join teams th on th.id=m.h join teams ta on ta.id=m.a where (not (m.lg = any(th.lgs)) or not (m.lg = any(ta.lgs))) and m.lg not in ('EPL','LALIGA','SERIEA','BUNDES','LIGUE1','UCL','WORLDCUP','ASIA') order by m.lg limit 60`);
  console.log(r2.rows.map(x=>x.lg+' '+x.hcn+'('+x.hen+') v '+x.acn+'('+x.aen+')').join('\n'));
  await c.end();
})();
