const { Client } = require('pg');
(async () => {
  const c = new Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
  await c.connect();
  const r = await c.query("select th.cn h, ta.cn a, m.day, m.time from matches m join teams th on th.id=m.h join teams ta on ta.id=m.a where m.lg in ('BRAZIL_CAMPEONATO','CHILE_CAMPEONATO','AUSTRIA_BUNDESLIGA','BELGIUM_FIRST_DIV') order by m.day, m.time limit 40");
  r.rows.forEach(x=>console.log(x.day+' '+x.time+'  '+x.h+' v '+x.a));
  await c.end();
})();
