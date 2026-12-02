const { Client } = require('pg');
(async()=>{
  const c=new Client({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});
  await c.connect();
  await c.query("update matches set time='14:00' where id='jc3068903'");
  console.log('temp 14:00 set');
  await c.end();
})();
