const { Client } = require('pg');
const u = 'postgresql://postgres.vxknvyeqhpakvjjdbjwj:Xsp2026!Fb%23Nb9q@aws-1-ap-northeast-1.pooler.supabase.com:5432/postgres';
(async () => {
  const c = new Client({ connectionString: u });
  await c.connect();
  const r = await c.query("select id,home_cn,away_cn,odds from matches where id='m20'").catch(async () => {
    return c.query("select * from matches where id='m20'");
  });
  console.log(JSON.stringify(r.rows));
  await c.end();
})().catch((e) => { console.log('ERR', e.message); process.exit(1); });
