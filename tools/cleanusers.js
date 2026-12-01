const { Client } = require('pg');
const u = 'postgresql://postgres.vxknvyeqhpakvjjdbjwj:Xsp2026!Fb%23Nb9q@aws-1-ap-northeast-1.pooler.supabase.com:5432/postgres';
(async () => {
  const c = new Client({ connectionString: u });
  await c.connect();
  const b = await c.query("delete from bets where ticket in ('BTEST001')");
  const l = await c.query("delete from ledger where uid in ('UTEST001','UTEST002')");
  const us = await c.query("delete from users where uid in ('UTEST001','UTEST002')");
  const cnt = await c.query('select (select count(*) from users) users, (select count(*) from ledger) ledger, (select count(*) from bets) bets');
  console.log('deleted', b.rowCount, l.rowCount, us.rowCount, '| remaining', JSON.stringify(cnt.rows[0]));
  await c.end();
})().catch((e) => { console.log('ERR', e.message); process.exit(1); });
