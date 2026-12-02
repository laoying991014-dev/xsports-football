const { Client } = require('pg');
(async () => {
  const c = new Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
  await c.connect();
  const r = await c.query(`select t.id, t.cn, t.en, t.ab, t.lgs from teams t where t.id in (select h from matches union select a from matches) and (t.cn is null or t.cn !~ '[\\u4e00-\\u9fa5]')`);
  console.log('non-cn', r.rowCount); r.rows.forEach(x => console.log(x.id + ' ' + x.cn + ' / ' + x.en));
  await c.end();
})();
