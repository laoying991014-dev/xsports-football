const { Client } = require('pg');
(async () => {
  const c = new Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
  await c.connect();
  const d = await c.query("select column_name,data_type from information_schema.columns where table_name='teams' order by ordinal_position");
  console.log(d.rows.map(x => x.column_name + ':' + x.data_type).join('\n'));
  const t = await c.query('select * from teams limit 3');
  console.log(JSON.stringify(t.rows, null, 1));
  const n = await c.query('select count(*)::int as c from teams');
  console.log('count', n.rows[0].c);
  await c.end();
})();
