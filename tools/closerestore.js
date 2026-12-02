const { Client } = require('pg');
(async()=>{
  const c=new Client({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});
  await c.connect();
  await c.query("update matches set time='16:30' where id='jc3068903'");
  const r=await c.query("select day,time,st from matches where id='jc3068903'");
  console.log('restored',r.rows[0]);
  await c.end();
})();
