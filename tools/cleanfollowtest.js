const { Client } = require('pg');
(async()=>{
  const c=new Client({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});
  await c.connect();
  const u=await c.query("select uid from users where username='0911112299'");
  for(const row of u.rows){ await c.query('delete from follows where uid=$1',[row.uid]); await c.query('delete from ledger where uid=$1',[row.uid]); await c.query('delete from bets where client=$1',[row.uid]); }
  await c.query("delete from users where username='0911112299'");
  console.log('cleaned',u.rows.length);
  await c.end();
})();
