const { Client } = require('pg');
const u = 'postgresql://postgres.vxknvyeqhpakvjjdbjwj:Xsp2026!Fb%23Nb9q@aws-1-ap-northeast-1.pooler.supabase.com:5432/postgres';
(async () => {
  const c = new Client({ connectionString: u });
  await c.connect();
  const del = await c.query("delete from matches where id in ('m20','mtest')");
  const cnt = await c.query('select count(*) from matches');
  console.log('deleted', del.rowCount, 'remaining', cnt.rows[0].count);
  await c.end();
})().catch((e) => { console.log('ERR', e.message); process.exit(1); });
