const { Client } = require('pg');
(async () => {
  const c = new Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
  await c.connect();
  const q = await c.query("select id,cn,ab,logo is not null haslogo,logo from teams where id in (select h from matches where jc is not null union select a from matches where jc is not null)");
  console.log('jc teams',q.rowCount,'no logo',q.rows.filter(r=>!r.haslogo).length);
  q.rows.filter(r=>!r.haslogo).forEach(r=>console.log('NO',r.id,r.cn));
  const s = await c.query("select value from settings where key='jc_last'"); console.log('jc_last',s.rows[0]);
  await c.end();
})();
