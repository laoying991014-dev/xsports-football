const { Client } = require('pg');
const feed = require('../src/feed');
const API_KEY = 'ef181e66ef2c1dbf09619457ba9b3c0c';
const DOM = ['BRAZIL_CAMPEONATO', 'CHILE_CAMPEONATO', 'BELGIUM_FIRST_DIV', 'AUSTRIA_BUNDESLIGA'];
(async () => {
  const c = new Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
  await c.connect();
  const del = await c.query(`delete from matches m using teams th, teams ta
    where th.id=m.h and ta.id=m.a and m.lg = any($1)
      and (not (m.lg = any(th.lgs)) or not (m.lg = any(ta.lgs)))`, [DOM]);
  console.log('deleted mismatched rows', del.rowCount);
  const plan = [
    { lg: 'BRAZIL_CAMPEONATO', sport: 'soccer_brazil_campeonato', markets: 'h2h' },
    { lg: 'CHILE_CAMPEONATO', sport: 'soccer_chile_campeonato', markets: 'h2h' },
    { lg: 'BELGIUM_FIRST_DIV', sport: 'soccer_belgium_first_div', markets: 'h2h' },
    { lg: 'AUSTRIA_BUNDESLIGA', sport: 'soccer_austria_bundesliga', markets: 'h2h' },
  ];
  const out = await feed.syncFixtures(c, { apiKey: API_KEY, plan });
  console.log(JSON.stringify({ upserted: out.upserted, creditUsed: out.creditUsed, remaining: out.remaining, dropped: out.dropped, sports: out.sports.map(s => s.lg + ':' + (s.error || s.events)) }, null, 1));
  const q = await c.query(`select m.lg, count(*)::int c, count(*) filter (where not (m.lg = any(th.lgs)) or not (m.lg = any(ta.lgs))) bad
    from matches m join teams th on th.id=m.h join teams ta on ta.id=m.a where m.lg = any($1) group by 1 order by 1`, [DOM]);
  console.log(q.rows);
  await c.end();
})();
