const { Client } = require('pg');
const map = require('../data/team-cn.json');
(async () => {
  const c = new Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
  await c.connect();
  let n = 0;
  for (const [en, cn] of Object.entries(map)) {
    const r = await c.query("update teams set cn=$2 where en=$1 and (cn is null or cn !~ '[\\u4e00-\\u9fa5]')", [en, cn]);
    n += r.rowCount;
  }
  const q = await c.query("select count(*)::int total, count(*) filter (where cn ~ '[\\u4e00-\\u9fa5]') cnok from teams where id in (select h from matches union select a from matches)");
  console.log('updated', n, 'used teams cn coverage', q.rows[0]);
  await c.end();
})();
