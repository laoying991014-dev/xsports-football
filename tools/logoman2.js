const { Pool } = require('pg');
const p = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
(async () => {
  try {
    const r = await p.query("select id, cn, en, ab, logo from teams where cn like '%曼联%' or en ilike '%oxford%' or ab='OXF' or id='OXF'");
    console.log('teams', JSON.stringify(r.rows, null, 1));
    const m = await p.query("select id, lg, h, a, day, time from matches where h='MUN' or a='MUN' or h='OXF' or a='OXF' order by day,time");
    console.log('matches', JSON.stringify(m.rows, null, 1));
  } catch (e) {
    console.log('ERR', e.message);
  } finally {
    await p.end();
  }
})();
