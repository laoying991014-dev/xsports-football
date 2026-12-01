const { Client } = require('pg');
(async () => {
  const c = new Client({ connectionString: 'postgresql://postgres.vxknvyeqhpakvjjdbjwj:Xsp2026!Fb%23Nb9q@aws-1-ap-northeast-1.pooler.supabase.com:5432/postgres', ssl: { rejectUnauthorized: false } });
  await c.connect();
  const d = await c.query('delete from bets');
  const r = await c.query('select count(*)::int n from bets');
  console.log('deleted', d.rowCount, 'remaining', r.rows[0].n);
  await c.end();
})();
