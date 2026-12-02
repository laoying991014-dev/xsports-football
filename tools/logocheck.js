const { Pool } = require('pg');
const p = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
(async () => {
  try {
    const r = await p.query("select id, cn, en, ab, logo from teams where cn like '%曼%' order by id");
    console.log('rows', r.rows.length);
    console.log(JSON.stringify(r.rows, null, 1));
  } catch (e) {
    console.log('ERR', e.message);
  } finally {
    await p.end();
  }
})();
