const { Client } = require('pg');
const u = 'postgresql://postgres.vxknvyeqhpakvjjdbjwj:Xsp2026!Fb%23Nb9q@aws-1-ap-northeast-1.pooler.supabase.com:5432/postgres';
(async () => {
  const c = new Client({ connectionString: u });
  await c.connect();
  console.log('users', JSON.stringify((await c.query('select uid,name,balance,status from users')).rows));
  console.log('bets', JSON.stringify((await c.query('select id,ticket,client,stake,status from bets order by id')).rows));
  console.log('ledger', JSON.stringify((await c.query('select uid,kind,amount,balance,ref,remark from ledger order by id')).rows));
  if (process.argv[2] === 'clean') {
    const l = await c.query("delete from ledger where uid = 'UTESTUI'");
    const us = await c.query("delete from users where uid = 'UTESTUI'");
    console.log('cleanup UTESTUI', l.rowCount, us.rowCount);
  }
  await c.end();
})().catch((e) => { console.log('ERR', e.message); process.exit(1); });
